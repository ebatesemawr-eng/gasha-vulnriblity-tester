import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';
import { getToken } from 'firebase/app-check';
import { app, appCheck, auth, configured } from './auth.js';

export const AI_MODEL_NAME =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_FIREBASE_AI_MODEL) ||
  'gemini-3.5-flash-lite';

export const aiConfigured = Boolean(configured && app);

let aiClient = null;

function getAiClient() {
  if (!aiConfigured) return null;
  if (!aiClient) {
    aiClient = getAI(app, { backend: new GoogleAIBackend() });
  }
  return aiClient;
}

function computeScore(summary = {}) {
  return Math.max(
    0,
    100 - 15 * (summary.High || 0) - 5 * (summary.Medium || 0) - (summary.Low || 0)
  );
}

function buildScanContextBlock(scan) {
  if (!scan) return 'No specific scan is attached right now.';
  const s = scan.summary || {};
  const score = computeScore(s);
  const alerts = Array.isArray(scan.alerts) ? scan.alerts : [];
  const topAlerts = alerts
    .slice(0, 20)
    .map((a, i) => {
      const desc = String(a.description || '').replace(/\s+/g, ' ').slice(0, 180);
      const sol = String(a.solution || '').replace(/\s+/g, ' ').slice(0, 180);
      const sampleUrl = Array.isArray(a.urls) && a.urls[0] ? ` | sample=${a.urls[0]}` : '';
      return `${i + 1}. [${a.risk}] ${a.name} (${a.count || 0} URLs${sampleUrl})\n   Desc: ${desc}\n   Current Solution Note: ${sol}`;
    })
    .join('\n');

  return [
    `Attached Scan Target: ${scan.url || scan.domain || 'Unknown'}`,
    `Scan Date: ${scan.date || 'Unknown'}`,
    `Estimated Security Score: ${score}/100`,
    `Severity Counts: High=${s.High || 0}, Medium=${s.Medium || 0}, Low=${s.Low || 0}, Informational=${s.Informational || 0}`,
    topAlerts ? `Detected Findings:\n${topAlerts}` : 'Detected Findings: None reported.',
  ].join('\n');
}

export function buildFullScanAnalysisPrompt(scan) {
  const target = scan?.url || scan?.domain || 'this website';
  const s = scan?.summary || {};
  const score = computeScore(s);
  return (
    `Analyze the attached security scan results for ${target} (Score: ${score}/100, ` +
    `High: ${s.High || 0}, Medium: ${s.Medium || 0}, Low: ${s.Low || 0}, Info: ${s.Informational || 0}). ` +
    `Analyze the actual findings provided; do not invent issues or claim the score is a formal industry rating. ` +
    `Give me: (1) an executive summary of the most meaningful risks and what could happen, ` +
    `(2) a prioritized improvement plan with urgency, expected impact, and the finding each action addresses, ` +
    `(3) concrete configuration or code examples appropriate to the detected technologies, and ` +
    `(4) a short verification checklist, including how to confirm the fix with a GASHA rescan. ` +
    `Call out uncertainty when scan evidence is insufficient and distinguish observed facts from recommendations.`
  );
}

function buildSystemInstruction(lang = 'en', scanContext = null) {
  const languageNote =
    lang === 'am'
      ? 'Respond primarily in clear, natural Amharic (keeping standard technical security terms like OWASP, XSS, SQLi, CSP, HSTS, HTTPS, and code snippets in English).'
      : 'Respond in clear, professional, beginner-friendly yet technically accurate English.';

  return [
    'You are GASHA Support AI, a professional application security advisor embedded inside the GASHA Vulnerability Scanner support widget.',
    'Your primary job is to analyze the user\'s scan results and recommend practical, prioritized methods to improve their website\'s security posture.',
    'When analyzing scan results, structure your answer clearly with:',
    '1. **Risk Summary**: Plain-English overview of what matters most and why.',
    '2. **Priority Improvement Plan**: Step-by-step methods ordered by severity (High -> Medium -> Low) to improve the security score.',
    '3. **Actionable Fixes**: Copy-pasteable server headers, Nginx/Apache/PHP/code examples, or OWASP best practices tailored to the actual findings.',
    '4. **Verification Tip**: How the user can re-scan with GASHA to confirm the fix.',
    'Guidelines:',
    '- Always assume the user is testing websites they own or have written authorization to test. Refuse requests to attack or exploit unauthorized targets.',
    '- Keep responses concise, well-formatted with bullet points and code blocks, and easy for a beginner developer to apply.',
    languageNote,
    '',
    'Current Scan Context:',
    buildScanContextBlock(scanContext),
  ].join('\n');
}

function mapAiError(err) {
  const msg = String(err?.message || err || '');
  const code = String(err?.code || '');

  if (/not[_ -]?found/i.test(code + ' ' + msg)) {
    return new Error(
      'The configured Gemini model was not found. GASHA now defaults to gemini-3.5-flash-lite; if VITE_FIREBASE_AI_MODEL is set in your environment, update it to gemini-3.5-flash-lite and restart or redeploy.'
    );
  }
  if (/401|unauthenticated|unauthorized/i.test(code + ' ' + msg)) {
    return new Error(
      'Firebase AI Logic returned 401 after GASHA refreshed the signed-in Firebase account. Check the browser console for App Check 403 errors first; local debug tokens must be registered in Firebase Console → Security → App Check → Apps → Manage debug tokens. If App Check is valid, confirm Firebase AI Logic and Firebase Authentication use the same Firebase project and review AI Logic → Settings.'
    );
  }
  if (/api-not-enabled|firebaseai|generative-language|403|permission/i.test(code + ' ' + msg)) {
    return new Error(
      'Firebase AI Logic (Gemini Developer API) is not yet enabled or permitted for this Firebase project. Open Firebase Console -> AI -> Firebase AI Logic, enable Gemini Developer API, and ensure your API key allows it.'
    );
  }
  if (/quota|429|resource-exhausted/i.test(code + ' ' + msg)) {
    return new Error('AI rate limit or quota reached. Please wait a moment and try again.');
  }
  if (/network|fetch|offline/i.test(code + ' ' + msg)) {
    return new Error(
      'GASHA could not connect to the Firebase AI/Gemini service. Check the failed request in your browser’s Developer Tools → Network tab. A blocked request, firewall, ad blocker, or Firebase AI Logic/API key configuration can cause this even when other internet access works. If you changed Firebase settings or .env values, restart the frontend dev server and try again.'
    );
  }
  return new Error(msg || 'Failed to generate AI response.');
}

function chatKey(uid) {
  return uid ? `gasha-ai-chat:${uid}` : null;
}

export function loadAiChat(uid) {
  const key = chatKey(uid);
  if (!key) return [];
  try {
    const raw = JSON.parse(localStorage.getItem(key));
    return Array.isArray(raw) ? raw.slice(-40) : [];
  } catch (e) {
    return [];
  }
}

export function saveAiChat(uid, messages) {
  const key = chatKey(uid);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify((messages || []).slice(-40)));
  } catch (e) {}
}

export function clearAiChat(uid) {
  const key = chatKey(uid);
  if (!key) return;
  try {
    localStorage.removeItem(key);
  } catch (e) {}
}

export async function askGashaAi({
  prompt,
  history = [],
  lang = 'en',
  scanContext = null,
  onChunk = null,
}) {
  // Firebase AI Logic attaches the Firebase Auth token when its AI service is
  // initialized. Wait for persisted Auth state before creating that service or
  // sending a request, otherwise the first request after reload can be sent
  // without the user's token.
  if (auth) {
    await auth.authStateReady();
    if (!auth.currentUser) {
      throw new Error('Sign in to Firebase before using GASHA AI.');
    }
    // Refresh the cached token before Firebase AI Logic reads the Auth
    // provider. This avoids sending an expired or stale credential after a
    // long-lived browser session or a recent sign-in/configuration change.
    await auth.currentUser.getIdToken(true);
  }

  if (!appCheck) {
    throw new Error(
      'Firebase App Check is not initialized. For local development, enable the App Check debug provider and register its browser token in Firebase Console → Security → App Check → Apps → Manage debug tokens. For a deployed app, configure the web app with a reCAPTCHA Enterprise site key.'
    );
  }
  try {
    await getToken(appCheck);
  } catch (err) {
    console.warn('[GASHA AI] Firebase App Check token could not be obtained:', err?.code || err?.message);
    throw new Error(
      'Firebase could not obtain a valid App Check token. On localhost, copy the App Check debug token from the browser console and register it in Firebase Console → Security → App Check → Apps → Manage debug tokens, then reload the page. For production, use a registered reCAPTCHA Enterprise provider.'
    );
  }

  const ai = getAiClient();
  if (!ai) {
    throw new Error('Firebase is not configured. Add your Firebase keys in .env to use GASHA AI.');
  }

  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) {
    throw new Error('Please enter a security question.');
  }

  try {
    const model = getGenerativeModel(ai, {
      model: AI_MODEL_NAME,
      systemInstruction: buildSystemInstruction(lang, scanContext),
    });

    // Build Gemini multi-turn history (must alternate user/model and start with user)
    const formattedHistory = [];
    for (const msg of history) {
      if (!msg || !msg.text) continue;
      const role = msg.role === 'model' ? 'model' : 'user';
      if (formattedHistory.length === 0 && role !== 'user') continue;
      if (formattedHistory.length > 0 && formattedHistory[formattedHistory.length - 1].role === role) {
        continue;
      }
      formattedHistory.push({
        role,
        parts: [{ text: String(msg.text) }],
      });
    }
    if (formattedHistory.length > 0 && formattedHistory[formattedHistory.length - 1].role === 'user') {
      formattedHistory.pop();
    }

    const chat = model.startChat({ history: formattedHistory });

    if (typeof onChunk === 'function') {
      try {
        const streamRes = await chat.sendMessageStream(cleanPrompt);
        let fullText = '';
        for await (const chunk of streamRes.stream) {
          const partText = typeof chunk?.text === 'function' ? chunk.text() : '';
          if (partText) {
            fullText += partText;
            onChunk(fullText);
          }
        }
        if (!fullText) {
          const finalRes = await streamRes.response;
          fullText = typeof finalRes?.text === 'function' ? finalRes.text() : '';
          if (fullText) onChunk(fullText);
        }
        return fullText || 'No response generated.';
      } catch (streamErr) {
        const res = await chat.sendMessage(cleanPrompt);
        const text = typeof res?.response?.text === 'function' ? res.response.text() : '';
        if (text) {
          onChunk(text);
          return text;
        }
        throw streamErr;
      }
    }

    const res = await chat.sendMessage(cleanPrompt);
    return (typeof res?.response?.text === 'function' ? res.response.text() : '') || 'No response generated.';
  } catch (err) {
    throw mapAiError(err);
  }
}
