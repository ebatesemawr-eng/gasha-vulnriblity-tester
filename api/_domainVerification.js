import { randomBytes, createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { lookup, resolveTxt } from 'node:dns/promises';
import { adminDb, requireUser } from './_adminAuth.js';

const CHALLENGE_TTL_MS = 5 * 60 * 60 * 1000;
const PROOF_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export function normalizeDomain(input) {
  const value = String(input || '').trim();
  if (!value || value.length > 2048) throw httpError(400, 'Enter a valid public domain name.');

  let parsed;
  try {
    parsed = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    throw httpError(400, 'Enter a valid public domain name.');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
  const labels = hostname.split('.');
  const blockedSuffixes = new Set(['localhost', 'local', 'internal', 'test', 'invalid']);
  if (
    parsed.username || parsed.password || parsed.port || parsed.search || parsed.hash ||
    (parsed.pathname && parsed.pathname !== '/') ||
    !hostname.includes('.') || hostname.length > 253 || isIP(hostname) ||
    blockedSuffixes.has(labels.at(-1)) ||
    labels.some((label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
  ) {
    throw httpError(400, 'Enter a public domain name without a path, port, or IP address.');
  }

  return hostname;
}

export function domainRecordName(hostname) {
  return `_gasha-verification.${hostname}`;
}

function validHttpProofPath(path) {
  return /^\/\.well-known\/gasha-verification\/[a-f0-9]{32}\.txt$/.test(String(path || ''));
}

function domainDocId(hostname) {
  return createHash('sha256').update(hostname).digest('hex');
}

function domainPath(uid, collection, hostname) {
  return `users/${uid}/${collection}/${domainDocId(hostname)}`;
}

async function readTxt(recordName) {
  try {
    const records = await resolveTxt(recordName);
    return records.map((parts) => parts.join(''));
  } catch (error) {
    if (error.code === 'ENODATA' || error.code === 'ENOTFOUND' || error.code === 'NXDOMAIN') return [];
    throw httpError(503, 'DNS could not be checked right now. Please try again shortly.');
  }
}

function isPublicIpv4(address) {
  const parts = address.split('.').map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b, c] = parts;
  return !(
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 198 && (b === 18 || b === 19 || b === 51 && c === 100)) ||
    (a === 203 && b === 0 && c === 113)
  );
}

function ipv6Groups(address) {
  let value = address.toLowerCase().split('%')[0];
  if (value.includes('.')) {
    const lastColon = value.lastIndexOf(':');
    const octets = value.slice(lastColon + 1).split('.').map(Number);
    if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return null;
    value = `${value.slice(0, lastColon)}:${((octets[0] << 8) | octets[1]).toString(16)}:${((octets[2] << 8) | octets[3]).toString(16)}`;
  }
  const halves = value.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const fillCount = halves.length === 2 ? 8 - left.length - right.length : 0;
  const raw = halves.length === 2 ? [...left, ...Array(Math.max(0, fillCount)).fill('0'), ...right] : left;
  if (raw.length !== 8) return null;
  const groups = raw.map((part) => parseInt(part || '0', 16));
  return groups.some((part) => !Number.isInteger(part) || part < 0 || part > 0xffff) ? null : groups;
}

function isPublicAddress(address) {
  const version = isIP(address);
  if (version === 4) return isPublicIpv4(address);
  if (version !== 6) return false;
  const groups = ipv6Groups(address);
  if (!groups) return false;
  const first = groups[0];
  const isGlobalUnicast = first >= 0x2000 && first <= 0x3fff;
  return isGlobalUnicast && !(
    first === 0x2001 && (groups[1] < 0x0200 || groups[1] === 0x0db8) ||
    first === 0x2002 ||
    first === 0x3fff && groups[1] <= 0x0fff
  );
}

async function assertPublicDns(hostname) {
  let addresses;
  try {
    addresses = await lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw httpError(403, 'The hostname must resolve to a public website before it can be scanned.');
  }
  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw httpError(403, 'The hostname must resolve only to public IP addresses before it can be scanned.');
  }
}

async function checkHttpProof(hostname, proofPath, token) {
  if (!validHttpProofPath(proofPath)) return false;
  try {
    const response = await fetch(`https://${hostname}${proofPath}`, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(7000),
      headers: { Accept: 'text/plain' },
    });
    if (!response.ok || !response.body) return false;
    let body = '';
    for await (const chunk of response.body) {
      body += Buffer.from(chunk).toString('utf8');
      if (body.length > 512) return false;
    }
    return body.trim() === token;
  } catch {
    return false;
  }
}

async function checkVerificationProof(hostname, verification) {
  if (Number(verification?.expiresAt) <= Date.now() || !verification?.token) return false;
  if (verification.method === 'http') {
    await assertPublicDns(hostname);
    return checkHttpProof(hostname, verification.proofPath, verification.token);
  }
  const records = await readTxt(verification.recordName || domainRecordName(hostname));
  await assertPublicDns(hostname);
  return records.includes(verification.token);
}

export async function createDomainChallenge(uid, input) {
  const hostname = normalizeDomain(input);
  const proofExpiresAt = Date.now() + PROOF_TTL_MS;
  const token = `gasha-verification=${uid}:${proofExpiresAt}:${randomBytes(24).toString('hex')}`;
  const recordName = domainRecordName(hostname);
  const proofPath = `/.well-known/gasha-verification/${randomBytes(16).toString('hex')}.txt`;
  const expiresAt = Date.now() + CHALLENGE_TTL_MS;
  await adminDb().doc(domainPath(uid, 'domainChallenges', hostname)).set({
    hostname,
    token,
    recordName,
    proofPath,
    expiresAt,
    proofExpiresAt,
    createdAt: new Date().toISOString(),
  });
  return { hostname, recordName, recordType: 'TXT', recordValue: token, proofPath, expiresAt, proofExpiresAt };
}

export async function verifyDomainChallenge(uid, input, method = 'dns') {
  const hostname = normalizeDomain(input);
  const proofMethod = String(method || 'dns').toLowerCase();
  if (!['dns', 'http'].includes(proofMethod)) throw httpError(400, 'Choose DNS or website-file verification.');
  const db = adminDb();
  const challengeRef = db.doc(domainPath(uid, 'domainChallenges', hostname));
  const challengeSnap = await challengeRef.get();
  if (!challengeSnap.exists) throw httpError(404, 'Create a DNS challenge for this domain first.');

  const challenge = challengeSnap.data();
  if (!challenge?.token || !challenge?.recordName || !challenge?.proofPath || Number(challenge.expiresAt) < Date.now()) {
    await challengeRef.delete();
    throw httpError(410, 'This verification challenge expired. Create a new one.');
  }

  await assertPublicDns(hostname);
  if (proofMethod === 'dns') {
    const records = await readTxt(challenge.recordName);
    if (!records.includes(challenge.token)) {
      throw httpError(409, 'The verification TXT record was not found yet. Check the DNS name and value, then try again.');
    }
  } else if (!(await checkHttpProof(hostname, challenge.proofPath, challenge.token))) {
    throw httpError(409, 'The website verification file was not found. Publish it at the shown path, deploy the site, and try again.');
  }

  await db.doc(domainPath(uid, 'verifiedDomains', hostname)).set({
    hostname,
    token: challenge.token,
    recordName: challenge.recordName,
    proofPath: challenge.proofPath,
    method: proofMethod,
    verifiedAt: new Date().toISOString(),
    expiresAt: Number(challenge.proofExpiresAt) || 0,
  });
  await challengeRef.delete();
  return hostname;
}

export async function listVerifiedDomains(uid) {
  const snap = await adminDb().collection(`users/${uid}/verifiedDomains`).get();
  return Promise.all(snap.docs.map(async (doc) => {
    const data = doc.data();
    if (!data.hostname || !data.token) return null;
    let active = false;
    try { active = await checkVerificationProof(data.hostname, data); } catch {}
    return {
      hostname: data.hostname,
      verifiedAt: data.verifiedAt || '',
      active,
      method: data.method || 'dns',
      proofPath: data.proofPath || '',
      token: data.token,
      expiresAt: Number(data.expiresAt) || 0,
    };
  })).then((items) => items.filter(Boolean));
}

export async function assertVerifiedTarget(uid, rawUrl) {
  let url;
  try {
    url = new URL(String(rawUrl || ''));
  } catch {
    throw httpError(400, 'A valid http(s) URL is required.');
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw httpError(400, 'A valid http(s) URL is required.');
  }

  const hostname = normalizeDomain(url.hostname);
  const snap = await adminDb().doc(domainPath(uid, 'verifiedDomains', hostname)).get();
  if (!snap.exists) throw httpError(403, 'Verify ownership of this exact hostname before scanning it.');

  const verification = snap.data();
  if (!verification?.token) {
    throw httpError(403, 'Domain verification is incomplete. Verify the domain again before scanning.');
  }
  if (Number(verification.expiresAt) <= Date.now()) {
    throw httpError(403, 'Domain verification expired. Create and verify a new ownership challenge before scanning.');
  }
  if (!(await checkVerificationProof(hostname, verification))) {
    const message = verification.method === 'http'
      ? 'The website verification file is missing. Restore it and verify the domain again.'
      : 'The domain verification TXT record is missing. Restore it and verify the domain again.';
    throw httpError(403, message);
  }
  return hostname;
}

export async function requireVerifiedTarget(req, rawUrl) {
  const user = await requireUser(req);
  await assertVerifiedTarget(user.uid, rawUrl);
  return user;
}

export function sendDomainError(res, error) {
  const status = Number(error?.status) || 500;
  const message = status >= 500 ? 'Could not verify domain ownership right now.' : error.message;
  return res.status(status).json({ error: message });
}
