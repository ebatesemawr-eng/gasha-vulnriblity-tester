import { useEffect, useState } from 'react';
import {
  createDomainChallenge,
  getVerifiedDomains,
  verifyDomain,
} from './scanApi.js';

export default function DomainVerification({ onSelectHostname, selectedHostname = '' }) {
  const [domain, setDomain] = useState('');
  const [domains, setDomains] = useState([]);
  const [challenge, setChallenge] = useState(null);
  const [method, setMethod] = useState('dns');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function refreshDomains() {
    const data = await getVerifiedDomains();
    setDomains(Array.isArray(data.domains) ? data.domains : []);
  }

  function formatExpiry(expiresAt) {
    const timestamp = Number(expiresAt);
    if (!timestamp) return 'Expiry unavailable';
    const remaining = timestamp - Date.now();
    const date = new Date(timestamp).toLocaleDateString(undefined, {
      month: 'short', day: 'numeric', year: 'numeric',
    });
    if (remaining <= 0) return `Expired ${date}`;
    const days = Math.ceil(remaining / (24 * 60 * 60 * 1000));
    return `Expires ${date} · ${days} ${days === 1 ? 'day' : 'days'} left`;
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
      setMethod('dns');
      setMessage('Challenge created. Choose one verification method below.');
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
      <h3 id="verified-domains-title">Verify and select a website</h3>
      <p className="muted">
        Verify that you can control a hostname, then select it for scanning. Keep its DNS record or proof file available; GASHA checks the proof before each scan.
      </p>

      <div className="domain-flow-step">
        <div className="domain-step-heading">
          <span className="domain-step-number">1</span>
          <div><b>Enter the website hostname</b><span className="muted">Use the exact hostname you plan to scan, such as example.com or www.example.com.</span></div>
        </div>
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
      </div>

      {challenge && (
        <div className="domain-flow-step" aria-live="polite">
          <div className="domain-step-heading">
            <span className="domain-step-number">2</span>
            <div><b>Choose one verification method</b><span className="muted">Both methods prove control of {challenge.hostname}. Complete either DNS TXT or website-file verification.</span></div>
          </div>

          <div className="domain-proof-methods" role="radiogroup" aria-label="Verification method">
            <label className={`domain-proof-method-option ${method === 'dns' ? 'selected' : ''}`}>
              <input type="radio" name="domain-proof-method" value="dns" checked={method === 'dns'} onChange={() => setMethod('dns')} disabled={busy} />
              <span><b>DNS TXT record</b><small>Add a record in the domain's DNS settings.</small></span>
            </label>
            <label className={`domain-proof-method-option ${method === 'http' ? 'selected' : ''}`}>
              <input type="radio" name="domain-proof-method" value="http" checked={method === 'http'} onChange={() => setMethod('http')} disabled={busy} />
              <span><b>Website file</b><small>Publish a text file on the target website.</small></span>
            </label>
          </div>

          {method === 'dns' ? (
            <div className="domain-challenge">
              <b>DNS TXT record</b>
              <div><span>Type</span><code>TXT</code></div>
              <div><span>Name / host</span><code>{challenge.recordName}</code></div>
              <div><span>Value</span><code>{challenge.recordValue}</code></div>
              <button className="btn p" type="button" onClick={() => handleVerify('dns')} disabled={busy}>
                {busy ? 'Checking…' : 'Check DNS record'}
              </button>
            </div>
          ) : (
            <div className="domain-challenge">
              <b>Website verification file</b>
              <span className="muted">Place this file in the target website's public web root so it is served at the URL path below, then deploy that website.</span>
              <div><span>URL path</span><code>{challenge.proofPath}</code></div>
              <div><span>File contents</span><code>{challenge.recordValue}</code></div>
              <span className="muted">For Vite or React, save it under public/ followed by this path. For other hosting, put it in the document root.</span>
              <button className="btn p" type="button" onClick={() => handleVerify('http')} disabled={busy}>
                {busy ? 'Checking…' : 'Check website file'}
              </button>
            </div>
          )}
          <span className="domain-expiry-note">This setup challenge expires in five hours. A verified hostname is valid for 30 days; keep its proof in place.</span>
        </div>
      )}

      {message && <p className="domain-verification-message" role="status">{message}</p>}
      {error && <p className="domain-verification-error" role="alert">{error}</p>}

      <div className="domain-flow-step verified-domain-list">
        <div className="domain-step-heading">
          <span className="domain-step-number">3</span>
          <div><b>Select a verified website</b><span className="muted">Choose an active hostname to fill the scan target below.</span></div>
        </div>
        {domains.length ? domains.map((item) => {
          const selected = selectedHostname.toLowerCase() === item.hostname.toLowerCase();
          const proofName = item.method === 'http' ? 'Website file' : 'DNS TXT';
          return (
            <div className={`verified-domain-card ${selected ? 'selected' : ''}`} key={item.hostname}>
              <div className="verified-domain-card-main">
                <div className="verified-domain-card-title">
                  <b>{item.hostname}</b>
                  <span className={item.active ? 'domain-proof-active' : 'domain-proof-missing'}>
                    {item.active ? 'Verified' : 'Needs attention'}
                  </span>
                </div>
                <span className="verified-domain-meta">
                  {item.active ? `${proofName} proof · ${formatExpiry(item.expiresAt)}` : `${proofName} proof missing or expired`}
                </span>
              </div>
              <button
                className="btn s verified-domain-select"
                type="button"
                onClick={() => onSelectHostname?.(item.hostname)}
                disabled={!item.active || !onSelectHostname}
                aria-pressed={selected}
              >
                {selected ? 'Selected for scan' : 'Use for scan'}
              </button>
            </div>
          );
        }) : <span className="muted">Verified websites will appear here after you complete a challenge.</span>}
        {domains.length > 0 && <span className="muted">To remove a site from this list, remove its website proof file or DNS TXT record.</span>}
      </div>
    </section>
  );
}
