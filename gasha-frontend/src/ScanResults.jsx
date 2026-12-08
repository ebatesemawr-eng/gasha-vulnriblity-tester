import React, { useState } from 'react';
import { Donut, RC } from './ScanViz.jsx';
import { downloadReport, downloadCsv } from './report.js';
import { ChevronDown, ChevronUp, ExternalLink, Sparkles } from 'lucide-react';

const LEVELS = ['High', 'Medium', 'Low', 'Informational'];
const track = { background: 'rgba(128,128,128,.25)', borderRadius: 4, height: 8 };
const dot = (c) => ({ width: 10, height: 10, borderRadius: 2, background: c, display: 'inline-block', flex: '0 0 auto' });

function Card({ title, children, style }) {
  return (
    <div style={{ border: '1px solid rgba(128,128,128,.25)', borderRadius: 12, padding: 16, minWidth: 0, ...style }}>
      <div style={{ fontWeight: 600, marginBottom: 12 }}>{title}</div>
      {children}
    </div>
  );
}

export default function ScanResults({ res, scan, onAskAi }) {
  const [expanded, setExpanded] = useState({});
  const [filterRisk, setFilterRisk] = useState('All');

  const toggleExpand = (key) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const n = (k) => res.summary[k] || 0;
  const total = LEVELS.reduce((a, k) => a + n(k), 0);
  const max = Math.max(1, ...LEVELS.map(n));

  return (
    <div className="panel" style={{ marginTop: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
        <div>
          <b style={{ fontSize: 20 }}>Scan Results</b>
          {scan && (
            <div style={{ fontSize: 13, opacity: 0.7, marginTop: 4 }}>
              Target: <span style={{ color: '#00ff66' }}>{scan.url}</span> · {total} finding{total !== 1 ? 's' : ''} identified
            </div>
          )}
        </div>
        {scan && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn p" type="button" onClick={() => downloadReport(scan)}>
              Download Report (HTML)
            </button>
            <button className="btn" type="button" onClick={() => downloadCsv(scan)}>
              Download CSV
            </button>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', gap: 12 }}>
        {LEVELS.map((k) => (
          <button
            key={k}
            type="button"
            className={`risk-filter-card ${filterRisk === k ? 'is-selected' : ''}`}
            onClick={() => setFilterRisk(filterRisk === k ? 'All' : k)}
            style={{ borderColor: RC[k] }}
          >
            <div style={{ fontSize: 28, color: RC[k], fontWeight: 700 }}>{n(k)}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <span>{k}</span>
              {filterRisk === k && <span style={{ fontSize: 11, color: RC[k] }}>Filtered</span>}
            </div>
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 16, marginTop: 20 }}>
        <Card title="Severity Distribution">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, flexWrap: 'wrap' }}>
            <Donut parts={LEVELS.map((k) => [RC[k], n(k)])} label="issues" />
            <div>
              {LEVELS.map((k) => (
                <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '5px 0', fontSize: 13 }}>
                  <i style={dot(RC[k])} />
                  <span style={{ minWidth: 92 }}>{k}</span>
                  <b>{n(k)}</b>
                  <span style={{ opacity: 0.6 }}>({total ? Math.round((n(k) / total) * 100) : 0}%)</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card title="Findings by Severity">
          {LEVELS.map((k) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '10px 0' }}>
              <span style={{ flex: '0 0 96px', fontSize: 13 }}>{k}</span>
              <div style={{ flex: 1, ...track, height: 14 }}>
                <div style={{ width: (n(k) / max) * 100 + '%', height: 14, borderRadius: 4, background: RC[k], transition: 'width .4s' }} />
              </div>
              <b style={{ width: 28, textAlign: 'right' }}>{n(k)}</b>
            </div>
          ))}
        </Card>
      </div>

      <Card title="Findings & Remediation Guidance" style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          {['All', ...LEVELS].map((r) => (
            <button
              key={r}
              type="button"
              className={'btn' + (filterRisk === r ? ' p' : '')}
              onClick={() => setFilterRisk(r)}
              style={{ fontSize: 12, padding: '4px 12px' }}
            >
              {r} {r !== 'All' ? `(${n(r)})` : `(${total})`}
            </button>
          ))}
        </div>

        {LEVELS.filter((k) => filterRisk === 'All' || filterRisk === k).map((k) => {
          const list = res.alerts.filter((a) => a.risk === k);
          if (!list.length) return null;
          const m = Math.max(1, ...list.map((a) => a.count));

          return (
            <div key={k} style={{ marginTop: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: RC[k], fontWeight: 700, fontSize: 13, letterSpacing: 1, marginBottom: 8 }}>
                <i style={dot(RC[k])} />
                {k.toUpperCase()} ({list.length} types · {list.reduce((sum, a) => sum + a.count, 0)} total instances)
              </div>

              {list.map((a, i) => {
                const key = `${k}-${i}-${a.name}`;
                const isOpen = !!expanded[key];

                return (
                  <div
                    key={key}
                    style={{
                      margin: '8px 0',
                      borderRadius: 8,
                      border: '1px solid ' + (isOpen ? RC[k] : 'rgba(128,128,128,.2)'),
                      background: isOpen ? 'rgba(255,255,255,0.03)' : 'transparent',
                      overflow: 'hidden',
                      transition: 'border-color .2s',
                    }}
                  >
                    <button
                      type="button"
                      className="finding-row-trigger"
                      onClick={() => toggleExpand(key)}
                      aria-expanded={isOpen}
                    >
                      <div style={{ flex: '1 1 280px', minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: isOpen ? RC[k] : 'inherit' }}>
                          {a.name}
                        </div>
                        {!isOpen && a.solution && (
                          <div style={{ fontSize: 12, opacity: 0.65, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 2 }}>
                            Remediation: {a.solution}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <div style={{ width: 100, ...track, display: 'inline-block' }}>
                          <div style={{ width: (a.count / m) * 100 + '%', height: 8, borderRadius: 4, background: RC[k] }} />
                        </div>
                        <span style={{ fontSize: 12, opacity: 0.8, minWidth: 60, textAlign: 'right' }}>
                          {a.count} URL{a.count !== 1 ? 's' : ''}
                        </span>
                        {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </div>
                    </button>

                    {isOpen && (
                      <div style={{ padding: '0 14px 14px 14px', borderTop: '1px solid rgba(128,128,128,.15)', marginTop: 4 }}>
                        {a.description && (
                          <div style={{ marginTop: 10 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#38bdf8', letterSpacing: 0.5, marginBottom: 4 }}>
                              DESCRIPTION
                            </div>
                            <div style={{ fontSize: 13, lineHeight: 1.5, opacity: 0.9, whiteSpace: 'pre-line' }}>
                              {a.description}
                            </div>
                          </div>
                        )}

                        {a.solution && (
                          <div style={{ marginTop: 12 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#00ff66', letterSpacing: 0.5, marginBottom: 4 }}>
                              RECOMMENDED REMEDIATION
                            </div>
                            <div style={{ fontSize: 13, lineHeight: 1.5, background: 'rgba(0,255,102,0.06)', padding: 10, borderRadius: 6, border: '1px solid rgba(0,255,102,0.2)', whiteSpace: 'pre-line' }}>
                              {a.solution}
                            </div>
                          </div>
                        )}

                        {a.urls && a.urls.length > 0 && (
                          <div style={{ marginTop: 12 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.5, marginBottom: 4 }}>
                              AFFECTED ENDPOINTS ({a.urls.length} sample{a.urls.length !== 1 ? 's' : ''})
                            </div>
                            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, opacity: 0.85, wordBreak: 'break-all' }}>
                              {a.urls.map((u, idx) => (
                                <li key={idx} style={{ margin: '3px 0' }}>
                                  <a href={u} target="_blank" rel="noreferrer" style={{ color: '#00ff66', textDecoration: 'none' }}>
                                    {u} <ExternalLink size={10} style={{ display: 'inline', verticalAlign: 'middle' }} />
                                  </a>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {a.reference && (
                          <div style={{ marginTop: 10, fontSize: 11, opacity: 0.65 }}>
                            <b>Reference: </b>
                            {a.reference.split('\n').filter(Boolean).map((ref, idx) => (
                              <span key={idx} style={{ marginRight: 8 }}>
                                <a href={ref} target="_blank" rel="noreferrer" style={{ color: '#38bdf8' }}>
                                  Reference {idx + 1}
                                </a>
                              </span>
                            ))}
                          </div>
                        )}

                        {typeof onAskAi === 'function' && (
                          <div style={{ marginTop: 12 }}>
                            <button
                              type="button"
                              className="btn"
                              style={{ fontSize: 12, padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                              onClick={() => onAskAi(a, scan)}
                            >
                              <Sparkles size={14} color="#00ff66" />
                              <span>Explain &amp; Fix with AI</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </Card>
    </div>
  );
}
