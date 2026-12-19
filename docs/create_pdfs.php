<?php

declare(strict_types=1);

require __DIR__ . '/vendor/autoload.php';
require __DIR__ . '/vendor/setasign/fpdf/fpdf.php';

const GASHA_GREEN = [8, 127, 61];

function pdfText(string $text): string
{
    $converted = iconv('UTF-8', 'Windows-1252//TRANSLIT', $text);
    return $converted === false ? $text : $converted;
}

function buildPdf(string $path, string $title, string $subtitle, array $sections): void
{
    $pdf = new FPDF();
    $pdf->SetMargins(19, 19, 19);
    $pdf->SetAutoPageBreak(true, 19);
    $pdf->AddPage();

    $pdf->SetTextColor(...GASHA_GREEN);
    $pdf->SetFont('Arial', 'B', 24);
    $pdf->Cell(0, 13, 'GASHA', 0, 1);
    $pdf->Ln(3);

    $pdf->SetTextColor(0, 0, 0);
    $pdf->SetFont('Arial', 'B', 18);
    $pdf->MultiCell(0, 9, pdfText($title));
    $pdf->Ln(2);

    $pdf->SetFont('Arial', '', 11);
    $pdf->MultiCell(0, 7, pdfText($subtitle));
    $pdf->Ln(5);

    foreach ($sections as [$heading, $body]) {
        $pdf->SetTextColor(...GASHA_GREEN);
        $pdf->SetFont('Arial', 'B', 14);
        $pdf->Ln(4);
        $pdf->MultiCell(0, 8, pdfText($heading));

        $pdf->SetTextColor(0, 0, 0);
        $pdf->SetFont('Arial', '', 11);
        if (is_array($body)) {
            foreach ($body as $index => $item) {
                $pdf->Cell(9, 7, (string) ($index + 1) . '.');
                $pdf->MultiCell(0, 7, pdfText($item));
            }
        } else {
            $pdf->MultiCell(0, 7, pdfText($body));
        }
    }

    $pdf->Output('F', $path);
}

buildPdf(__DIR__ . '/gasha-security-awareness-guide.pdf', 'Security Awareness Guide', 'Understand website security scans and take safer next steps.', [
    ['What is GASHA?', 'GASHA helps authorized website owners discover common security weaknesses, understand their impact, and follow practical remediation guidance.'],
    ['How scanning works', [
        'Enter a website you own or are authorized to test.',
        'Confirm authorization and choose a quick or full scan.',
        'The scanner reviews pages, endpoints, headers, cookies, and configuration signals.',
        'Results are grouped by severity with affected URLs and fixes.',
    ]],
    ['Understanding severity', [
        'High: prioritize immediately.',
        'Medium: address soon and verify related controls.',
        'Low: improve security hygiene.',
        'Informational: useful context or hardening advice.',
    ]],
    ['Good security habits', 'Keep software updated, use HTTPS, protect cookies, validate input, configure security headers, apply access controls, remove unnecessary services, and retest after changes.'],
    ['Responsible use', 'Only scan systems you own or have explicit permission to assess. Treat scan results as guidance to verify and prioritize.'],
]);

buildPdf(__DIR__ . '/gasha-project-presentation.pdf', 'Website Project Presentation', 'Security scanning, reporting, and user awareness platform.', [
    ['Project purpose', 'GASHA helps authorized website owners understand security posture, review findings, track scan history, and learn practical remediation steps.'],
    ['User workflow', [
        'Sign in and open the scan workspace.',
        'Enter a target URL and confirm authorization.',
        'Select a quick passive scan or full vulnerability scan.',
        'Monitor the live terminal-style scan interface.',
        'Review severity-based findings, affected URLs, and fixes.',
        'Use the AI assistant and export reports.',
    ]],
    ['Technology', [
        'React, JSX, JavaScript, and CSS provide the component UI, state, interactions, and responsive design.',
        'Vite provides the development server and production build pipeline.',
        'Vercel provides hosting and serverless API routes.',
        'Firebase Authentication manages identity and Firestore stores user-scoped scan history.',
        'Firebase AI Logic connects Gemini to scan context for explanations and remediation guidance.',
    ]],
    ['Architecture workflow', 'Target validation -> scan request -> crawling or active analysis -> progress polling -> normalized results -> dashboard, AI explanations, and reports.'],
    ['Responsible use', 'The platform is intended only for websites owned by the user or covered by explicit permission. Findings should be verified and remediated in a controlled process.'],
    ['Summary', 'GASHA combines a React frontend, Vercel serverless APIs, Firebase services, and AI assistance into one practical website security workflow.'],
]);
