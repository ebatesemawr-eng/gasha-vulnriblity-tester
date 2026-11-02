# GASHA // Automated Vulnerability & Security Intelligence Platform

<p align="center">
  <img src="gasha-frontend/public/logo.webp" alt="GASHA Logo" width="100" height="100" />
</p>

<p align="center">
  <strong>Next-Gen Automated Web Vulnerability Auditor & SAST/DAST Security Platform</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-Active-00ff66?style=flat-square&logo=shield" alt="Status" />
  <img src="https://img.shields.io/badge/React-19-00e5ff?style=flat-square&logo=react" alt="React" />
  <img src="https://img.shields.io/badge/Vite-Bundler-10b981?style=flat-square&logo=vite" alt="Vite" />
  <img src="https://img.shields.io/badge/Security-OWASP%20Top%2010-38bdf8?style=flat-square&logo=security" alt="OWASP" />
  <img src="https://img.shields.io/badge/License-MIT-gray?style=flat-square" alt="License" />
</p>

---

## 🛡️ Overview

**GASHA** is an enterprise-grade automated web vulnerability scanner and code auditor designed to help developers, security researchers, and teams detect critical security flaws before adversaries can exploit them. 

Featuring a futuristic cyber-HUD interface, GASHA combines real-time URL surface crawlers, dynamic fuzzing, and heuristic static code analysis to surface OWASP Top 10 risks, security header misconfigurations, and source code logic flaws with actionable, developer-ready remediation guidance.

---

## ✨ Key Features

- **🌐 Dynamic Application Security Testing (DAST):**  
  Automated multi-endpoint crawler and active vulnerability scanner that tests targets for SQL Injection (SQLi), Cross-Site Scripting (XSS), Cross-Site Request Forgery (CSRF), and security header leakages.

- **💻 Static Application Security Testing (SAST):**  
  Source code analyzer that inspects application files for hardcoded secrets, dangerous sinks (`innerHTML`, `eval`), and improper input validation patterns.

- **🔬 Interactive Vulnerability & Remediation Lab:**  
  A built-in interactive sandbox allowing developers to explore exploit vectors side-by-side with verified code patches and CVSS 3.1 impact scores.

- **📡 Real-Time Threat Intelligence & Live Ticker:**  
  Integrated cyber news aggregator and telemetry ticker tracking live CVE advisories, zero-day alerts, and industry threat feeds.

- **📊 Comprehensive Audit Reports:**  
  One-click export of verified scan results to detailed HTML executive summaries and structured CSV data.

- **⚡ Modern Futuristic HUD Interface:**  
  Designed with an edge-to-edge responsive layout, 3D holographic tilt physics, real-time radar HUD canvas, and optional Web Audio API procedural sound feedback.

---

## 🛠️ Tech Stack

- **Frontend:** [React](https://react.dev/), [Vite](https://vitejs.dev/)
- **Icons & Visuals:** [Lucide React](https://lucide.dev/), HTML5 Canvas 2D (Interactive Radar & Matrix Streams)
- **Audio:** Web Audio API Procedural Synthesizer
- **Authentication:** Firebase Auth (Google, GitHub, Facebook)
- **Styling:** Vanilla CSS with custom design tokens (Cyber Obsidian, Neon Green & Electric Cyan)

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [npm](https://www.npmjs.com/) or [yarn](https://yarnpkg.com/)

### Installation & Local Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/ebatesemawr-eng/gasha-vulnriblity-tester.git
   cd gasha-vulnriblity-tester
   ```

2. **Navigate to the frontend directory:**
   ```bash
   cd gasha-frontend
   ```

3. **Install dependencies:**
   ```bash
   npm install
   ```

4. **Launch the local development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

5. **Build for production:**
   ```bash
   npm run build
   ```

---

## 📁 Project Structure

```text
gasha-vulnriblity-tester/
├── Backend/                 # Scanner backend engine & API services
├── gasha-frontend/          # Web application client
│   ├── public/              # Static assets (logos, shield graphic)
│   ├── src/
│   │   ├── auth.js          # Authentication handlers
│   │   ├── config.js        # Global app settings & social links
│   │   ├── CyberTicker.jsx  # Live cyber threat telemetry ticker
│   │   ├── Dash.jsx         # SOC Dashboard & scan history console
│   │   ├── FuturisticRadar.jsx # 360° rotating radar HUD canvas
│   │   ├── i18n.js          # Bilingual translations (English & Amharic)
│   │   ├── main.jsx         # Main router, header, and hero view
│   │   ├── Matrix.jsx       # Interactive cursor constellation rain
│   │   ├── NewsFeed.jsx     # Threat intel news feed
│   │   ├── report.js        # HTML / CSV report generator
│   │   ├── scanApi.js       # Scan engine API connector
│   │   ├── sound.js         # Web Audio API cyber synthesizer
│   │   ├── style.css        # Futuristic cyber theme styles
│   │   └── VulnerabilityLab.jsx # Interactive exploit & patch lab
│   ├── index.html           # HTML entry point with JetBrains Mono font
│   └── package.json
└── README.md
```

---

## ⚖️ Ethical Use & Disclaimer

> [!IMPORTANT]
> **GASHA is intended solely for authorized security assessments, defensive hardening, and educational research.**  
> Users must obtain explicit written authorization before scanning any third-party website, server, or application. Unauthorized security testing may violate local and international cyber laws.

---

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).
