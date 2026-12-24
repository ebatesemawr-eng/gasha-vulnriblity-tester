function save(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const fileBase = (s) =>
  'gasha-' + s.domain.replace(/[^a-z0-9.-]/gi, '_') + '-' + new Date(s.date).toISOString().slice(0, 10);

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const safeUrl = (value) => {
  try {
    const parsed = new URL(String(value ?? '').trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
};

const RISK_COLORS = {
  High: '#ef4444',
  Medium: '#f59e0b',
  Low: '#10b981',
  Informational: '#00ff66',
};

const SEVERITY_ORDER = ['High', 'Medium', 'Low', 'Informational'];

export function buildHtmlReport(scan) {
  const summary = scan?.summary || {};
  const alerts = Array.isArray(scan?.alerts) ? scan.alerts : [];
  const totalFindings = SEVERITY_ORDER.reduce((sum, key) => sum + (Number(summary[key]) || 0), 0);
  const maxSummary = Math.max(1, ...SEVERITY_ORDER.map((key) => Number(summary[key]) || 0));
  const targetUrl = String(scan?.url || '');
  const safeTarget = safeUrl(targetUrl);
  const scannedDate = scan?.date ? new Date(scan.date).toLocaleString() : 'Unknown';

  const summaryCards = SEVERITY_ORDER.map((key) => {
    const value = Number(summary[key]) || 0;
    const color = RISK_COLORS[key];
    return `
      <div class="stat-card" style="border-top: 3px solid ${color};">
        <div class="stat-value" style="color: ${color};">${value}</div>
        <div class="stat-label">${escapeHtml(key)}</div>
      </div>`;
  }).join('');

  const overviewBars = SEVERITY_ORDER.map((key) => {
    const value = Number(summary[key]) || 0;
    const width = Math.round((value / maxSummary) * 100);
    const color = RISK_COLORS[key];
    return `
      <div class="bar-row">
        <span class="bar-label">${escapeHtml(key)}</span>
        <div class="bar-track">
          <div class="bar-fill" style="width: ${width}%; background: ${color};"></div>
        </div>
        <span class="bar-value">${value}</span>
      </div>`;
  }).join('');

  const findingsHtml = alerts.length
    ? alerts.map((a, i) => {
        const risk = SEVERITY_ORDER.includes(a.risk) ? a.risk : 'Informational';
        const color = RISK_COLORS[risk];
        const urls = Array.isArray(a.urls) ? a.urls.filter(Boolean) : [];
        const urlsHtml = urls.length
          ? `<div class="field">
              <div class="field-label">Affected URLs (${urls.length})</div>
              <ul class="url-list">
                ${urls.map((u) => {
                  const href = safeUrl(u);
                  return href
                    ? `<li><a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(u)}</a></li>`
                    : `<li>${escapeHtml(u)}</li>`;
                }).join('')}
              </ul>
            </div>`
          : '';

        const refs = String(a.reference || '')
          .split(/\r?\n/)
          .map((r) => r.trim())
          .filter(Boolean);
        const refsHtml = refs.length
          ? `<ul class="url-list">${refs.map((ref) => {
              const href = safeUrl(ref);
              return href
                ? `<li><a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(ref)}</a></li>`
                : `<li>${escapeHtml(ref)}</li>`;
            }).join('')}</ul>`
          : `<p class="muted">No reference was returned by the scanner.</p>`;

        return `
        <article class="finding" style="border-left: 4px solid ${color};">
          <header class="finding-header">
            <div class="finding-title-wrap">
              <span class="badge" style="color: ${color}; border-color: ${color};">${escapeHtml(risk)}</span>
              <h3>${i + 1}. ${escapeHtml(a.name || 'Unnamed Finding')}</h3>
            </div>
            <span class="occurrences">${Number(a.count) || 0} occurrence${Number(a.count) === 1 ? '' : 's'}</span>
          </header>
          <div class="finding-body">
            ${urlsHtml}
            <div class="field">
              <div class="field-label">Evidence</div>
              <p class="pre">${escapeHtml(a.evidence || 'No evidence was returned by the scanner.')}</p>
            </div>
            <div class="field">
              <div class="field-label">Explanation</div>
              <p class="pre">${escapeHtml(a.description || 'No explanation was returned by the scanner.')}</p>
            </div>
            <div class="field">
              <div class="field-label">Impact</div>
              <p class="pre">${escapeHtml(a.impact || 'Impact was not established by the available scanner evidence.')}</p>
            </div>
            <div class="field">
              <div class="field-label fix-label">Recommended Fix</div>
              <p class="pre fix-box">${escapeHtml(a.solution || 'No remediation guidance was returned by the scanner.')}</p>
            </div>
            <div class="field">
              <div class="field-label">References</div>
              ${refsHtml}
            </div>
          </div>
        </article>`;
      }).join('')
    : `<div class="empty">No vulnerabilities or informational findings were reported for this scan.</div>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>GASHA Security Report - ${escapeHtml(scan?.domain || targetUrl || 'Scan')}</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #050a08;
      --panel: #0c1612;
      --panel-alt: #10201a;
      --border: #1e352c;
      --text: #e2eee7;
      --muted: #8fb09e;
      --accent: #00ff66;
      --link: #38bdf8;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.55;
    }
    .header {
      background: linear-gradient(135deg, #072214 0%, #0b1913 100%);
      border-bottom: 1px solid var(--border);
      padding: 28px 24px;
    }
    .header-inner, main, footer {
      max-width: 1020px;
      margin: 0 auto;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 14px;
      margin-bottom: 14px;
    }
    .logo {
      width: 40px;
      height: 40px;
      border-radius: 8px;
      background: var(--accent);
      color: #031108;
      font-weight: 800;
      font-size: 22px;
      display: grid;
      place-items: center;
    }
    .brand-title { font-size: 22px; font-weight: 800; letter-spacing: 0.06em; }
    .brand-sub { font-size: 11px; color: var(--muted); letter-spacing: 0.14em; }
    h1 { margin: 0 0 8px; font-size: 26px; }
    .meta { display: flex; flex-wrap: wrap; gap: 16px; color: var(--muted); font-size: 14px; }
    .meta a { color: var(--accent); text-decoration: none; word-break: break-all; }
    main { padding: 28px 24px; display: grid; gap: 24px; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; }
    .stat-card, .panel, .finding {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
    }
    .stat-card { padding: 16px; }
    .stat-value { font-size: 32px; font-weight: 800; line-height: 1.1; }
    .stat-label { margin-top: 6px; font-size: 13px; color: var(--muted); }
    .grid-two { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 16px; }
    .panel { padding: 20px; }
    .panel h2, .section-title { margin: 0 0 14px; font-size: 15px; letter-spacing: 0.06em; color: var(--accent); text-transform: uppercase; }
    .bar-row { display: grid; grid-template-columns: 110px 1fr 40px; align-items: center; gap: 12px; margin: 10px 0; font-size: 13px; }
    .bar-track { height: 10px; background: var(--panel-alt); border-radius: 999px; overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 999px; }
    .bar-value { text-align: right; font-weight: 700; }
    .detail-list { margin: 0; padding: 0; list-style: none; display: grid; gap: 8px; font-size: 14px; }
    .detail-list span { color: var(--muted); }
    .findings { display: grid; gap: 16px; }
    .finding { overflow: hidden; }
    .finding-header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 16px 20px;
      background: var(--panel-alt);
      border-bottom: 1px solid var(--border);
    }
    .finding-title-wrap { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
    .finding-header h3 { margin: 0; font-size: 16px; }
    .badge {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 2px 9px;
      border-radius: 999px;
      border: 1px solid;
    }
    .occurrences { font-size: 13px; color: var(--muted); }
    .finding-body { padding: 18px 20px; display: grid; gap: 14px; }
    .field-label { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--link); margin-bottom: 6px; }
    .fix-label { color: var(--accent); }
    .pre { margin: 0; white-space: pre-line; word-break: break-word; font-size: 14px; }
    .fix-box {
      background: rgba(0, 255, 102, 0.06);
      border: 1px solid rgba(0, 255, 102, 0.22);
      border-radius: 8px;
      padding: 10px 12px;
    }
    .url-list { margin: 0; padding-left: 18px; font-size: 13px; word-break: break-all; }
    .url-list li { margin: 4px 0; }
    .url-list a { color: var(--accent); text-decoration: none; }
    .url-list a:hover { text-decoration: underline; }
    .muted { margin: 0; color: var(--muted); font-size: 14px; }
    .empty { padding: 24px; text-align: center; color: var(--muted); background: var(--panel); border: 1px dashed var(--border); border-radius: 12px; }
    footer { padding: 12px 24px 36px; font-size: 12px; color: var(--muted); text-align: center; }
    @media print {
      body { background: #fff; color: #111; }
      .header { background: #f3f7f4; }
      .stat-card, .panel, .finding, .finding-header { background: #fff; border-color: #d1d5db; }
      .meta a, .url-list a { color: #047857; }
    }
  </style>
</head>
<body>
  <header class="header">
    <div class="header-inner">
      <div class="brand">
        <div class="logo">G</div>
        <div>
          <div class="brand-title">GASHA</div>
          <div class="brand-sub">WEB SECURITY INTELLIGENCE</div>
        </div>
      </div>
      <h1>Security Assessment Report</h1>
      <div class="meta">
        <span>Target: ${safeTarget ? `<a href="${escapeHtml(safeTarget)}" target="_blank" rel="noopener noreferrer">${escapeHtml(targetUrl)}</a>` : escapeHtml(targetUrl || 'Unknown')}</span>
        <span>Scanned: ${escapeHtml(scannedDate)}</span>
        <span>Total Findings: <strong>${totalFindings}</strong></span>
      </div>
    </div>
  </header>
  <main>
    <section class="stats">${summaryCards}</section>
    <section class="grid-two">
      <div class="panel">
        <h2>Severity Overview</h2>
        ${overviewBars}
      </div>
      <div class="panel">
        <h2>Scan Details</h2>
        <ul class="detail-list">
          <li><span>Domain:</span> <strong>${escapeHtml(scan?.domain || targetUrl || 'Unknown')}</strong></li>
          <li><span>Findings:</span> <strong>${totalFindings}</strong></li>
          <li><span>Engine:</span> <strong>GASHA Analysis</strong></li>
          <li><span>Format:</span> <strong>HTML Security Report</strong></li>
        </ul>
      </div>
    </section>
    <section class="findings">
      <h2 class="section-title">Findings &amp; Remediation Guidance</h2>
      ${findingsHtml}
    </section>
  </main>
  <footer>Generated by GASHA security analysis.</footer>
</body>
</html>`;
}

// Downloads a self-contained HTML security report directly in the browser.
export function downloadHtml(scan) {
  save(fileBase(scan) + '.html', buildHtmlReport(scan), 'text/html;charset=utf-8');
}
const pdfEscape = (value) => String(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

export function downloadGuidePdf() {
  const lines = [
    'GASHA SECURITY AWARENESS GUIDE',
    'Understand your website security scan', '',
    'WHAT IS GASHA?',
    'GASHA helps website owners discover common security weaknesses and understand how to fix them.',
    'It is designed for awareness, learning, and authorized security testing.', '',
    'HOW THE WEBSITE WORKS',
    '1. Enter a website address you own or are authorized to test.',
    '2. Confirm authorization and choose a quick or full scan.',
    '3. The scanner discovers pages, endpoints, headers, cookies, and configuration signals.',
    '4. Results are grouped by severity and include practical remediation guidance.', '',
    'HOW TO READ RESULTS',
    'High: prioritize immediately because the weakness may create significant exposure.',
    'Medium: address soon; attackers may combine these issues with other weaknesses.',
    'Low: improve security hygiene and reduce avoidable risk.',
    'Informational: useful context or hardening advice that may not be directly exploitable.', '',
    'RESPONSIBLE USE',
    'Only scan systems you own or have explicit written permission to assess.',
    'Do not use findings to access, disrupt, or modify another person\'s system.',
    'Treat reports as guidance: verify each finding, prioritize business impact, and retest after fixes.', '',
    'GOOD SECURITY HABITS',
    'Keep software updated, use HTTPS, protect cookies, apply strong access controls,',
    'validate input, configure security headers, remove unnecessary services, and monitor changes.', '',
    'GASHA turns technical signals into understandable next steps. Start with the highest-risk finding,',
    'make one controlled improvement at a time, and run a new scan to confirm progress.', '',
    'Generated by GASHA security analysis.'
  ];
  const wrapped = lines.flatMap((line) => line ? Array.from({ length: Math.ceil(line.length / 92) }, (_, i) => line.slice(i * 92, i * 92 + 92)) : ['']);
  const pages = [];
  for (let i = 0; i < wrapped.length; i += 50) pages.push(wrapped.slice(i, i + 50));
  const objects = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>';
  pages.forEach((page, i) => {
    const pageId = 4 + i * 2;
    const contentId = pageId + 1;
    const header = i === 0 ? '0.02 0.04 0.03 rg 0 0 612 792 re f 0.04 0.18 0.1 rg 0 715 612 77 re f 0.05 0.78 0.4 rg 42 750 25 25 re f 0.02 0.04 0.03 rg BT /F1 16 Tf 49 756 Td (G) Tj ET 1 1 1 rg BT /F1 18 Tf 76 758 Td (GASHA) Tj ET 0.55 0.8 0.65 rg BT /F1 8 Tf 76 747 Td (SECURITY AWARENESS) Tj ET' : '0.02 0.04 0.03 rg 0 0 612 792 re f';
    const stream = `${header} 0.85 0.9 0.86 rg BT /F1 9 Tf 42 ${i === 0 ? 690 : 750} Td 12 TL ${page.map((line) => `(${pdfEscape(line)}) Tj T*`).join(' ')} ET`;
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });
  let pdf = '%PDF-1.4\n'; const offsets = [0];
  for (let i = 1; i < objects.length; i++) { offsets[i] = pdf.length; pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`; }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n${offsets.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n ').join('\n')}\ntrailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  save('gasha-security-awareness-guide.pdf', pdf, 'application/pdf');
}

export function downloadPresentationPdf() {
  const lines = [
    'GASHA WEBSITE PRESENTATION',
    'Security scanning, reporting, and user awareness platform', '',
    'PROJECT PURPOSE',
    'GASHA is a web application that helps authorized website owners understand security posture,',
    'review findings, track scan history, and learn practical remediation steps.', '',
    'USER WORKFLOW',
    '1. A user signs in and opens the scan workspace.',
    '2. The user enters a target URL and confirms authorization to test it.',
    '3. The user selects a quick passive scan or a full vulnerability scan.',
    '4. A live terminal-style interface displays the current scan activity and progress.',
    '5. Findings are grouped by severity with affected URLs and recommended fixes.',
    '6. The user reviews results, asks the AI assistant questions, and downloads reports.', '',
    'FRONTEND TECHNOLOGY',
    'React and JSX provide the component-based user interface and application state.',
    'Vite provides the development server and production build pipeline.',
    'JavaScript powers scan interactions, report generation, animations, and browser storage.',
    'CSS provides the responsive cyber-themed design, terminal interface, charts, and layout.', '',
    'BACKEND AND DEPLOYMENT',
    'Vercel hosts the web application and serverless API routes.',
    'The API layer normalizes targets, starts scans, polls progress, stops scans, and returns results.',
    'The application separates the browser interface from scan orchestration and result processing.', '',
    'FIREBASE SERVICES',
    'Firebase Authentication manages user sign-in and account identity.',
    'Cloud Firestore stores user-scoped scan history and report metadata.',
    'Firebase AI Logic connects the assistant to Gemini for explanations and remediation guidance.',
    'The AI assistant uses scan findings as context and returns beginner-friendly security advice.', '',
    'SCAN LIFECYCLE',
    'Target validation -> scan request -> crawl or active analysis -> progress polling -> results.',
    'Results are normalized into severity counts, finding descriptions, affected URLs, and fixes.',
    'The interface updates live while the scan runs and stores completed scans for later review.', '',
    'REPORTING AND UX',
    'Users can export PDF scan reports with findings and remediation details.',
    'The dashboard provides overview metrics, history, vulnerabilities, news, and an AI assistant.',
    'Accessible status updates, responsive layouts, reduced-motion support, and clear severity colors',
    'make the platform understandable for both technical and non-technical users.', '',
    'SECURITY AND RESPONSIBLE USE',
    'The platform is intended only for websites owned by the user or covered by explicit permission.',
    'Scan results are guidance for verification and remediation, not a guarantee of complete security.', '',
    'SUMMARY',
    'GASHA combines a React frontend, Vercel serverless APIs, Firebase identity and data services,',
    'and Gemini-powered assistance into one workflow for practical website security awareness.', '',
    'Prepared by GASHA security analysis.'
  ];
  const wrapped = lines.flatMap((line) => line ? Array.from({ length: Math.ceil(line.length / 92) }, (_, i) => line.slice(i * 92, i * 92 + 92)) : ['']);
  const pages = [];
  for (let i = 0; i < wrapped.length; i += 50) pages.push(wrapped.slice(i, i + 50));
  const objects = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>';
  pages.forEach((page, i) => {
    const pageId = 4 + i * 2; const contentId = pageId + 1;
    const header = i === 0 ? '0.02 0.04 0.03 rg 0 0 612 792 re f 0.04 0.18 0.1 rg 0 715 612 77 re f 0.05 0.78 0.4 rg 42 750 25 25 re f 0.02 0.04 0.03 rg BT /F1 16 Tf 49 756 Td (G) Tj ET 1 1 1 rg BT /F1 18 Tf 76 758 Td (GASHA) Tj ET 0.55 0.8 0.65 rg BT /F1 8 Tf 76 747 Td (PROJECT PRESENTATION) Tj ET' : '0.02 0.04 0.03 rg 0 0 612 792 re f';
    const stream = `${header} 0.85 0.9 0.86 rg BT /F1 9 Tf 42 ${i === 0 ? 690 : 750} Td 12 TL ${page.map((line) => `(${pdfEscape(line)}) Tj T*`).join(' ')} ET`;
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });
  let pdf = '%PDF-1.4\n'; const offsets = [0];
  for (let i = 1; i < objects.length; i++) { offsets[i] = pdf.length; pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`; }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n${offsets.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n ').join('\n')}\ntrailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  save('gasha-project-presentation.pdf', pdf, 'application/pdf');
}
