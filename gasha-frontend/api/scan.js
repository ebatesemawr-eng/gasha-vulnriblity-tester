// Vercel Serverless Function: Unified handler for /api/scan
import scanIndex from './scan/index.js';
import scanStatus from './scan/status.js';
import scanActive from './scan/active.js';
import scanResults from './scan/results.js';
import scanStop from './scan/stop.js';

export default async function handler(req, res) {
  const urlPath = req.url || '';
  const action = req.query?.action || '';

  if (urlPath.includes('/status') || action === 'status' || req.query?.spiderId || req.query?.scanId) {
    return scanStatus(req, res);
  }
  if (urlPath.includes('/active') || action === 'active') {
    return scanActive(req, res);
  }
  if (urlPath.includes('/results') || action === 'results' || (req.method === 'GET' && req.query?.url)) {
    return scanResults(req, res);
  }
  if (urlPath.includes('/stop') || action === 'stop') {
    return scanStop(req, res);
  }

  return scanIndex(req, res);
}
