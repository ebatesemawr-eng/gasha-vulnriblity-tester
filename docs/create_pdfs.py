from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, ListFlowable, ListItem

GREEN = colors.HexColor('#087f3d')
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='TitleG', parent=styles['Title'], textColor=GREEN, fontSize=24, spaceAfter=18))
styles.add(ParagraphStyle(name='H2G', parent=styles['Heading2'], textColor=GREEN, spaceBefore=16, spaceAfter=8))
styles.add(ParagraphStyle(name='BodyG', parent=styles['BodyText'], leading=16, spaceAfter=8))

def build(path, title, subtitle, sections):
    doc = SimpleDocTemplate(path, pagesize=letter, rightMargin=54, leftMargin=54, topMargin=54, bottomMargin=54)
    story = [Paragraph('GASHA', styles['TitleG']), Paragraph(title, styles['Title']), Paragraph(subtitle, styles['BodyG']), Spacer(1, 12)]
    for heading, body in sections:
        story.append(Paragraph(heading, styles['H2G']))
        if isinstance(body, list):
            story.append(ListFlowable([ListItem(Paragraph(item, styles['BodyG'])) for item in body], bulletType='1'))
        else:
            story.append(Paragraph(body, styles['BodyG']))
    doc.build(story)

build('docs/gasha-security-awareness-guide.pdf', 'Security Awareness Guide', 'Understand website security scans and take safer next steps.', [
    ('What is GASHA?', 'GASHA helps authorized website owners discover common security weaknesses, understand their impact, and follow practical remediation guidance.'),
    ('How scanning works', ['Enter a website you own or are authorized to test.', 'Confirm authorization and choose a quick or full scan.', 'The scanner reviews pages, endpoints, headers, cookies, and configuration signals.', 'Results are grouped by severity with affected URLs and fixes.']),
    ('Understanding severity', ['High: prioritize immediately.', 'Medium: address soon and verify related controls.', 'Low: improve security hygiene.', 'Informational: useful context or hardening advice.']),
    ('Good security habits', 'Keep software updated, use HTTPS, protect cookies, validate input, configure security headers, apply access controls, remove unnecessary services, and retest after changes.'),
    ('Responsible use', 'Only scan systems you own or have explicit permission to assess. Treat scan results as guidance to verify and prioritize.'),
])

build('docs/gasha-project-presentation.pdf', 'Website Project Presentation', 'Security scanning, reporting, and user awareness platform.', [
    ('Project purpose', 'GASHA helps authorized website owners understand security posture, review findings, track scan history, and learn practical remediation steps.'),
    ('User workflow', ['Sign in and open the scan workspace.', 'Enter a target URL and confirm authorization.', 'Select a quick passive scan or full vulnerability scan.', 'Monitor the live terminal-style scan interface.', 'Review severity-based findings, affected URLs, and fixes.', 'Use the AI assistant and export reports.']),
    ('Technology', ['React, JSX, JavaScript, and CSS provide the component UI, state, interactions, and responsive design.', 'Vite provides the development server and production build pipeline.', 'Vercel provides hosting and serverless API routes.', 'Firebase Authentication manages identity and Firestore stores user-scoped scan history.', 'Firebase AI Logic connects Gemini to scan context for explanations and remediation guidance.']),
    ('Architecture workflow', 'Target validation -> scan request -> crawling or active analysis -> progress polling -> normalized results -> dashboard, AI explanations, and reports.'),
    ('Responsible use', 'The platform is intended only for websites owned by the user or covered by explicit permission. Findings should be verified and remediated in a controlled process.'),
    ('Summary', 'GASHA combines a React frontend, Vercel serverless APIs, Firebase services, and AI assistance into one practical website security workflow.'),
])
