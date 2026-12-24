import { useEffect, useState } from 'react';
import {
  createDomainChallenge,
  getVerifiedDomains,
  verifyDomain,
} from './scanApi.js';

export default function DomainVerification() {
  const [domain, setDomain] = useState('');
  const [domains, setDomains] = useState([]);
  const [challenge, setChallenge] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function refreshDomains() {
    const data = await getVerifiedDomains();
    setDomains(Array.isArray(data.domains) ? data.domains : []);
  }

  useEffect(() => {
    let active = true;
    getVerifiedDomains()
      .then((data) => { if (active) setDomains(Array.isArray(data.domains) ? data.domains : []); })
      .catch((e) => { if (active) setError(e.message || 'Could not load verified domains.'); });
    return () => { active = false; };
  }, []);

  async function handleChallenge(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await createDomainChallenge(domain);
      setDomain(result.hostname);
      setChallenge(result);
      setMessage('Choose DNS verification or website-file verification below. Keep the chosen proof in place so GASHA can confirm ownership before each scan.');
    } catch (e) {
      setError(e.message || 'Could not create a verification challenge.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify(method) {
    if (!challenge) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await verifyDomain(challenge.hostname, method);
      await refreshDomains();
      const verifiedHostname = challenge.hostname;
      setChallenge(null);
      setMessage(`${verifiedHostname} is verified with ${method === 'http' ? 'website-file' : 'DNS'} proof. Scans are limited to this exact hostname.`);
    } catch (e) {
      setError(e.message || 'The ownership proof could not be verified.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel domain-verification-panel" aria-labelledby="verified-domains-title">
      <h3 id="verified-domains-title">Verify domain ownership</h3>
      <p className="muted">
        Prove control of each hostname with a DNS TXT record or a file on the website. GASHA only scans verified hostnames, and the chosen proof must remain in place.
      </p>

      <form className="domain-verification-form" onSubmit={handleChallenge}>
        <label htmlFor="verify-domain">Domain or hostname</label>
        <div className="domain-verification-controls">
          <input
            id="verify-domain"
            type="text"
            autoComplete="off"
            placeholder="example.com or www.example.com"
            value={domain}
            onChange={(event) => setDomain(event.target.value)}
            disabled={busy}
          />
          <button className="btn s" type="submit" disabled={busy || !domain.trim()}>
            {busy ? 'Please wait…' : 'Create verification challenge'}
          </button>
        </div>
      </form>

      {challenge && (
        <div className="domain-proof-options" aria-live="polite">
          <div className="domain-challenge">
            <b>DNS verification for {challenge.hostname}</b>
            <div><span>Type</span><code>TXT</code></div>
            <div><span>Name / host</span><code>{challenge.recordName}</code></div>
            <div><span>Value</span><code>{challenge.recordValue}</code></div>
            <button className="btn p" type="button" onClick={() => handleVerify('dns')} disabled={busy}>
              Check DNS and verify
            </button>
          </div>
          <div className="domain-challenge">
            <b>Website-file verification</b>
            <span className="muted">Place this file in the target website's public web root so it is served at the URL path below. Deploy the target site, then check it here.</span>
            <div><span>URL path</span><code>{challenge.proofPath}</code></div>
            <div><span>File contents</span><code>{challenge.recordValue}</code></div>
            <span className="muted">For Vite or React projects, put it under public/ followed by this path. Other hosts should place it in the document root so the same URL path works.</span>
            <button className="btn p" type="button" onClick={() => handleVerify('http')} disabled={busy}>
              Check website file and verify
            </button>
          </div>
          <span className="muted">The setup challenge expires in five hours. Verified access lasts 30 days; keep the chosen proof in place and renew it after that.</span>
        </div>
      )}

      {message && <p className="domain-verification-message" role="status">{message}</p>}
      {error && <p className="domain-verification-error" role="alert">{error}</p>}

      <div className="verified-domain-list">
        <b>Your verified domains</b>
        {domains.length ? domains.map((item) => (
          <div className="verified-domain-row" key={item.hostname}>
            <span>{item.hostname}</span>
            <span className={item.active ? 'domain-proof-active' : 'domain-proof-missing'}>
              {item.method === 'http' ? 'Website-file' : 'DNS TXT'} proof {item.active ? 'present' : 'missing'}
            </span>
          </div>
        )) : <span className="muted">No domains verified yet.</span>}
        {domains.length > 0 && <span className="muted">To revoke a domain, remove its website proof file or GASHA TXT record, depending on the verification method.</span>}
      </div>
    </section>
  );
}
