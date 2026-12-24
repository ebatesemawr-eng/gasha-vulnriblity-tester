import { startSpider, startActive, stopScan, getStatus, getResults } from './scanApi.js';
import { loadScans, fetchUserScans, saveScan, deleteScan, stats, activity } from './scanStore.js';
import { Donut, ActivityBars } from './ScanViz.jsx';
import ScanStatus, { MatrixRain } from './ScanLive.jsx';
import ScanResults from './ScanResults.jsx';
import DomainVerification from './DomainVerification.jsx';
import AiAssistant from './AiAssistant.jsx';
import NewsFeed from './NewsFeed.jsx';
import { downloadReport, downloadCsv } from './report.js';
import React, { useState, useRef, useEffect } from 'react';
import {
  Home, Link2, Clock, ShieldAlert, Compass, FileText, Settings,
  Globe, AlertTriangle, CheckCircle2, Activity, Lock, Wrench,
  BookOpen, ArrowRight, ExternalLink, Bug, Shield, BarChart3,
  Newspaper, PanelLeftClose, PanelLeftOpen, Trash2
} from 'lucide-react';

const GROUPS = [
  ['gMain', [['overview', Home, 'dOverview']]],
  ['gScan', [['scan', Link2, 'dUrl'], ['history', Clock, 'dHist']]],
  ['gInsights', [['vulns', ShieldAlert, 'dVuln'], ['reports', FileText, 'nReports'], ['news', Newspaper, 'dNews'], ['explore', Compass, 'dExplore']]],
  ['gSys', [['prefs', Settings, 'dSettings']]]
];
const TITLE = { overview: 'oTitle', scan: 'dUrl', history: 'dHist', vulns: 'dVuln', explore: 'dExplore', news: 'nwSub', reports: 'rTitle', prefs: 'dSettings' };
const SUB = { overview: 'oSub', scan: 'sSub', history: 'hSub', vulns: 'vSub', explore: 'eSub', news: 'nwSub', reports: 'rSub', prefs: 'stSub' };
const LINKS = [
  ['x1', ShieldAlert, 'https://owasp.org/www-project-top-ten/'],
  ['x2', Lock, 'https://cheatsheetseries.owasp.org/'],
  ['x3', Wrench, 'https://owasp.org/projects/'],
  ['x4', BookOpen, 'https://portswigger.net/web-security']
];
const TOP = ['SQL Injection', 'Cross-Site Scripting (XSS)', 'Security Misconfiguration', 'Sensitive Data Exposure', 'Broken Access Control'];
const SEV = ['#00ff66', '#10b981', '#059669', '#34d399'];
const RC = { High: '#ef4444', Medium: '#f59e0b', Low: '#10b981', Informational: '#00ff66' };

export default function Shell({ user, page, t, lang, setLang, theme, setTheme, matrixMotion, setMatrixMotion, soundOn, onToggleSound, scanMode, setScanMode }) {
  const uid = user?.uid || null;
  const [col, setCol] = useState(() => { try { return localStorage.getItem('gasha-side') === '1'; } catch (e) { return false; } });
  const toggle = () => { setCol(!col); try { localStorage.setItem('gasha-side', col ? '0' : '1'); } catch (e) {} };
  const [url, setUrl] = useState(() => {
    try {
      const p = sessionStorage.getItem('gasha-pending-target');
      if (p) {
        sessionStorage.removeItem('gasha-pending-target');
        return p;
      }
    } catch (e) {}
    return '';
  });
  const [ok, setOk] = useState(false);
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState(null);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const [liveSummary, setLiveSummary] = useState(null);
  const [pendingAiPrompt, setPendingAiPrompt] = useState(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [selectedScan, setSelectedScan] = useState(null);
  const scanRef = useRef({ spiderId: null, scanId: null, stopped: false });
  const [hist, setHist] = useState(() => loadScans(uid));

  useEffect(() => {
    let active = true;
    setRes(null);
    setErr('');
    setProg(null);
    setLiveSummary(null);
    setPendingAiPrompt(null);
    setSelectedScan(null);
    setHist(loadScans(uid));
    if (uid) {
      fetchUserScans(uid).then((synced) => {
        if (active) setHist(synced);
      });
    }
    return () => {
      active = false;
    };
  }, [uid]);

  const handleAskAi = (finding, scan) => {
    const prompt = [
      `Explain this vulnerability found on ${scan?.url || 'my target'} in simple terms and show me how to fix it:`,
      `- Issue: ${finding.name}`,
      `- Risk: ${finding.risk}`,
      finding.description ? `- Description: ${finding.description}` : '',
      finding.evidence ? `- Evidence: ${finding.evidence}` : '',
      finding.urls?.[0] ? `- Example URL: ${finding.urls[0]}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    setPendingAiPrompt({ id: Date.now(), scanId: scan?.id || null, text: prompt });
    setSupportOpen(true);
  };
  const st = stats(hist), act = activity(hist);
  const LEVELS = ['High', 'Medium', 'Low', 'Informational'];

  const scanRows = (list) => list.length ? (
    <div style={{ overflowX: 'auto' }}>
      <table className="tbl">
        <thead>
          <tr>
            {['tD', 'tS', 'tI', 'tDt'].map((c) => <th key={c}>{t(c)}</th>)}
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {list.map((x) => (
            <tr
              key={x.id}
              className="scan-row"
              onClick={() => {
                setRes({ summary: x.summary, alerts: x.alerts });
                setSelectedScan(x);
                if (page !== 'scan') location.hash = 'scan';
              }}
            >
              <td><b>{x.domain}</b></td>
              <td><span style={{ color: x.status === 'Completed' ? '#00ff66' : '#f59e0b' }}>{x.status}</span></td>
              <td>{Object.values(x.summary).reduce((a, b) => a + b, 0)}</td>
              <td>{new Date(x.date).toLocaleString()}</td>
              <td>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn" type="button" style={{ padding: '3px 8px', fontSize: 12 }} onClick={(e) => { e.stopPropagation(); downloadReport(x); }}>HTML</button>
                  <button className="btn" type="button" style={{ padding: '3px 8px', fontSize: 12 }} onClick={(e) => { e.stopPropagation(); downloadCsv(x); }}>CSV</button>
                  <button
                    className="btn"
                    type="button"
                    title="Delete scan"
                    aria-label="Delete scan"
                    style={{ padding: '3px 8px', fontSize: 12 }}
                    onClick={async (e) => {
                      e.stopPropagation();
                      const updated = await deleteScan(x.id, uid);
                      setHist(updated);
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : <Empty a="sEmptyT" b="sEmptyD" />;

  const Head = ({ i: I, k }) => <h3 className="ph"><I size={18} />{t(k)}</h3>;
  const Empty = ({ a, b }) => <div className="empty" role="status"><b>{t(a)}</b>{t(b)}</div>;

  function submit(e) {
    e.preventDefault();
    if (!ok) return setNote('sNeed');
    if (!/^https?:\/\/.+/i.test(url.trim())) return setNote('sBad');
    setNote(null);
    runScan(url.trim(), scanMode);
  }

  const handleStop = async () => {
    scanRef.current.stopped = true;
    try { await stopScan({ spiderId: scanRef.current.spiderId, scanId: scanRef.current.scanId, url }); } catch (e) {}
  };

  async function runScan(u, mode = 'quick') {
    if (busy) return;
    setBusy(true); setErr(''); setRes(null); setLiveSummary(null);
    scanRef.current = { spiderId: null, scanId: null, stopped: false };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    try {
      let k = 'Crawling site', p = 0;
      setProg({ k, p });
      const s = await startSpider(u, { maxChildren: mode === 'quick' ? 10 : 20 });
      scanRef.current.spiderId = s.spiderId;

      let spiderTicks = 0;
      while (p < 100 && !scanRef.current.stopped) {
        await sleep(2000);
        spiderTicks++;
        const stStatus = await getStatus({ spiderId: s.spiderId, url: u });
        p = Math.max(p, Number(stStatus.progress) || 0);
        if (stStatus.alertsSummary) setLiveSummary(stStatus.alertsSummary);
        setProg({ k, p });
        if (spiderTicks >= 25) break;
      }

      if (scanRef.current.stopped) {
        try { await stopScan({ spiderId: s.spiderId, url: u }); } catch (e) {}
      }

      if (mode === 'full' && !scanRef.current.stopped) {
        k = 'Scanning for vulnerabilities'; p = 0; setProg({ k, p });
        const a = await startActive(u);
        scanRef.current.scanId = a.scanId;

        let activeTicks = 0;
        while (p < 100 && !scanRef.current.stopped) {
          await sleep(3000);
          activeTicks++;
          const stStatus = await getStatus({ scanId: a.scanId, url: u });
          p = Math.max(p, Number(stStatus.progress) || 0);
          if (stStatus.alertsSummary) setLiveSummary(stStatus.alertsSummary);
          setProg({ k, p });
          if (activeTicks >= 60) break;
        }

        if (scanRef.current.stopped) {
          try { await stopScan({ scanId: a.scanId, url: u }); } catch (e) {}
        }
      }

      const r = await getResults(u);
      setRes(r);
      const saved = await saveScan(u, r, uid);
      setHist(saved.scans);
      setSelectedScan(saved.scans[0] || null);
      if (saved.error) setErr(saved.error);
    } catch (x) {
      try {
        const r = await getResults(u);
        if (r && Array.isArray(r.alerts)) {
          setRes(r);
          const saved = await saveScan(u, r, uid);
          setHist(saved.scans);
          setSelectedScan(saved.scans[0] || null);
          setErr(saved.error || x.message || 'Scan completed with a warning.');
        } else {
          setErr(x.message || 'Scan encountered an issue.');
        }
      } catch (err2) {
        setErr(x.message || 'Scan failed.');
      }
    }
    setProg(null);
    setBusy(false);
  }

  let selectedHostname = '';
  try { selectedHostname = new URL(url).hostname.toLowerCase(); } catch (e) {}

  const scanForm = (
    <>
      <DomainVerification
        selectedHostname={selectedHostname}
        onSelectHostname={(hostname) => setUrl(`https://${hostname}/`)}
      />
      <form className="panel" onSubmit={submit}>
        <label htmlFor="url">{t('sUrl')}</label>
        <input
          id="url"
          type="url"
          placeholder="https://example.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={busy}
        />

        <div className="scan-mode-row">
          <label className="scan-mode-option">
            <input
              type="radio"
              name="scanMode"
              value="quick"
              checked={scanMode === 'quick'}
              onChange={() => setScanMode('quick')}
              disabled={busy}
            />
            <span><b>Quick Security Scan</b> (Passive inspection of CSP, headers, cookies &amp; TLS · ~15–30s)</span>
          </label>
          <label className="scan-mode-option">
            <input
              type="radio"
              name="scanMode"
              value="full"
              checked={scanMode === 'full'}
              onChange={() => setScanMode('full')}
              disabled={busy}
            />
            <span><b>Full Vulnerability Scan</b> (Automated site crawling &amp; active testing)</span>
          </label>
        </div>

        <label className="chk" style={{ marginTop: 14 }}>
          <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} disabled={busy} />
          <span>{t('sAuth')}</span>
        </label>
        <div className="cta">
          <button className="btn p" type="submit" disabled={busy} aria-busy={busy}>
            {busy ? 'Scanning...' : t('start')} <ArrowRight size={16} />
          </button>
        </div>
      </form>
      {err && <div className="empty" role="alert"><b>Scan Notice</b>{err}</div>}
      {prog && <ScanStatus prog={prog} url={url.trim()} liveSummary={liveSummary} onStop={handleStop} showMatrix={matrixMotion} />}
      {res && <ScanResults res={res} scan={selectedScan || hist[0]} onAskAi={handleAskAi} />}
      {!err && !prog && !res && <Empty a={note || 'sEmptyT'} b={note ? '' : 'sEmptyD'} />}
    </>
  );

  let body = null;
  if (page === 'overview') body = (
    <>
      <div className="metrics">
        {[['m1', Globe, st.domains], ['m2', AlertTriangle, st.sev.High], ['m3', CheckCircle2, st.resolved], ['m4', Shield, st.score === null ? '—' : st.score + '/100']].map(([k, I, v], n) => (
          <div className={'m m' + n} key={k}>
            <span><I size={18} />{t(k)}</span>
            <strong>{hist.length ? v : '—'}</strong>
            <small>{hist.length ? '' : t('noData')}</small>
          </div>
        ))}
      </div>
      <div className="two">
        <div className="panel">
          <Head i={BarChart3} k="fSev" />
          <div className="sevbox">
            <Donut parts={LEVELS.map((k) => [RC[k], st.sev[k]])} label={t('total')} />
            <div className="leg">
              {LEVELS.map((k) => <div className="row" key={k}><span><i style={{ background: RC[k] }} />{k}</span><b>{hist.length ? st.sev[k] : '—'}</b></div>)}
            </div>
          </div>
        </div>
        <div className="panel"><Head i={Activity} k="fAct" /><ActivityBars data={act} /></div>
        <div className="panel">
          <Head i={ShieldAlert} k="fCat" />
          {Object.keys(st.cats).map((c, n) => (
            <div className="row" key={c}>
              <span style={{ minWidth: 130 }}>{c === 'fHdr' ? t(c) : c}</span>
              <div className="bar"><i style={{ display: 'block', height: '100%', minHeight: 8, borderRadius: 'inherit', width: (st.cats[c] / st.catMax * 100) + '%', background: SEV[n] }} /></div>
              <b>{hist.length ? st.cats[c] : '—'}</b>
            </div>
          ))}
        </div>
        <div className="panel"><Head i={Clock} k="fRecent" />{scanRows(hist.slice(0, 5))}</div>
      </div>
    </>
  );
  if (page === 'scan') body = scanForm;
  if (page === 'history') body = <div className="panel">{scanRows(hist)}</div>;
  if (page === 'vulns') body = res ? <ScanResults res={res} scan={selectedScan || hist[0]} onAskAi={handleAskAi} /> : (hist.length > 0 ? <ScanResults res={{ summary: hist[0].summary, alerts: hist[0].alerts }} scan={hist[0]} onAskAi={handleAskAi} /> : <div className="panel"><Empty a="vEmptyT" b="vEmptyD" /></div>);
  if (page === 'reports') body = hist.length > 0 ? (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 16 }}>
      {hist.map((item) => (
        <div key={item.id} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <b style={{ fontSize: 16 }}>{item.domain}</b>
              <div style={{ fontSize: 12, opacity: 0.65, marginTop: 2 }}>{new Date(item.date).toLocaleString()}</div>
            </div>
            <span style={{ fontSize: 12, color: '#00ff66', border: '1px solid rgba(0,255,102,0.4)', padding: '2px 8px', borderRadius: 12 }}>Completed</span>
          </div>
          <div style={{ display: 'flex', gap: 8, fontSize: 12 }}>
            <span style={{ color: RC.High }}>High: {item.summary?.High || 0}</span>
            <span style={{ color: RC.Medium }}>Med: {item.summary?.Medium || 0}</span>
            <span style={{ color: RC.Low }}>Low: {item.summary?.Low || 0}</span>
            <span style={{ color: RC.Informational }}>Info: {item.summary?.Informational || 0}</span>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 'auto' }}>
            <button className="btn p" type="button" style={{ flex: 1, fontSize: 12, padding: '6px 12px' }} onClick={() => downloadReport(item)}>Download HTML</button>
            <button className="btn" type="button" style={{ flex: 1, fontSize: 12, padding: '6px 12px' }} onClick={() => downloadCsv(item)}>Download CSV</button>
          </div>
        </div>
      ))}
      </div>
    </div>
  ) : <><div className="grid3" style={{ marginTop: 0 }}>{['rA', 'rB', 'rC'].map((k) => <div className="panel" key={k} style={{ marginTop: 0 }}><h3>{t(k)}</h3><p>{t('rNone')}</p></div>)}</div><Empty a="rEmptyT" b={t('rEmptyD')} /></>;

  if (page === 'prefs') body = (
    <div className="settings-grid">
      <section className="panel settings-card">
        <div className="settings-card-head"><Settings size={18} /><div><h3>Appearance</h3><p>Adjust the interface to your preference.</p></div></div>
        <label htmlFor="th">{t('theme')}</label>
        <select id="th" value={theme} onChange={(e) => setTheme(e.target.value)}>
          <option value="dark">{t('night')}</option>
          <option value="light">{t('day')}</option>
        </select>
        <label htmlFor="lg">{t('langL')}</label>
        <select id="lg" value={lang} onChange={(e) => setLang(e.target.value)}>
          <option value="en">{t('langEn')}</option>
          <option value="am">{t('langAm')}</option>
        </select>
      </section>
      <section className="panel settings-card">
        <div className="settings-card-head"><Activity size={18} /><div><h3>Workspace behavior</h3><p>Choose how GASHA looks and starts scans.</p></div></div>
        <label htmlFor="mx">Background animation</label>
        <select id="mx" value={matrixMotion ? 'on' : 'off'} onChange={(e) => setMatrixMotion && setMatrixMotion(e.target.value === 'on')}>
          <option value="on">Enabled</option>
          <option value="off">Disabled</option>
        </select>
        <label htmlFor="default-scan-mode">Default scan mode</label>
        <select id="default-scan-mode" value={scanMode} onChange={(e) => setScanMode(e.target.value)}>
          <option value="quick">Quick security scan</option>
          <option value="full">Full vulnerability scan</option>
        </select>
        <label htmlFor="ui-sounds">Interface sounds</label>
        <select id="ui-sounds" value={soundOn ? 'on' : 'off'} onChange={() => onToggleSound && onToggleSound()}>
          <option value="on">Enabled</option>
          <option value="off">Disabled</option>
        </select>
      </section>
    </div>
  );
  if (page === 'news') body = <NewsFeed t={t} lang={lang} />;
  if (page === 'explore') body = (
    <>
      <div className="xc">{LINKS.map(([k, I, u]) => <a key={k} href={u} target="_blank" rel="noreferrer"><h3><I size={20} />{t(k + 't')}<ExternalLink size={14} style={{ marginLeft: 'auto' }} /></h3><p>{t(k + 'd')}</p></a>)}</div>
      <div className="two">
        <div className="panel"><Head i={Bug} k="xTop" />{TOP.map((n) => <div className="row" key={n}><span>{n}</span></div>)}</div>
        <div className="panel"><Head i={Shield} k="xTips" />{[1, 2, 3, 4, 5].map((n) => <div className="tip" key={n}><span className="num">{n}</span><div><b>{t('p' + n + 't')}</b><small>{t('p' + n + 'd')}</small></div></div>)}</div>
      </div>
    </>
  );

  return (
    <section className="page on">
      <div className="shell" style={{ '--sw': col ? '68px' : '230px' }}>
        <aside className={'side' + (col ? ' c' : '')}>
          <button type="button" className="tg" onClick={toggle} aria-expanded={!col} aria-label={t(col ? 'expand' : 'collapse')} title={t(col ? 'expand' : 'collapse')}>
            {col ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            <span>{t('collapse')}</span>
          </button>
          {GROUPS.map(([g, items]) => (
            <div className="grp" key={g}>
              <div className="gl">{t(g)}</div>
              {items.map(([p, I, k]) => (
                <a key={p} href={'#' + p} title={t(k)} aria-label={t(k)} className={page === p ? 'on' : ''}>
                  <I size={18} /><span>{t(k)}</span>
                </a>
              ))}
            </div>
          ))}
        </aside>
        <div className={`dash ${page === 'scan' ? 'dash-scan' : ''}`}>
          {page === 'scan' ? (
            <section className="scan-workspace">
              {matrixMotion && (
                <div className="scan-workspace-matrix" aria-hidden="true">
                  <MatrixRain />
                </div>
              )}
              <div className="scan-workspace-content">
                <h2>{t(TITLE[page] || 'oTitle')}</h2>
                <p className="lead">{t(SUB[page] || 'oSub')}</p>
                {body}
              </div>
            </section>
          ) : (
            <>
              <h2>{t(TITLE[page] || 'oTitle')}</h2>
              <p className="lead">{t(SUB[page] || 'oSub')}</p>
              {body}
            </>
          )}
        </div>
      </div>
      <AiAssistant
        user={user}
        hist={hist}
        activeScanOverride={selectedScan}
        lang={lang}
        t={t}
        open={supportOpen}
        onOpenChange={setSupportOpen}
        pendingPrompt={pendingAiPrompt}
        onConsumePendingPrompt={() => setPendingAiPrompt(null)}
      />
    </section>
  );
}
