import { auth } from './auth.js';

export const ADMIN_EMAILS = new Set(['ebatesemawr@gmail.com', 'kekegkoo@gmail.com', 'gamtagamuse@gmail.com']);
export const isAdminEmail = (u) => ADMIN_EMAILS.has(String(u?.email || '').toLowerCase());

async function call(action, options = {}) {
  if (!auth?.currentUser) throw new Error('Administrator sign-in required.');
  const token = await auth.currentUser.getIdToken(true);
  const response = await fetch(`/api/admin?action=${encodeURIComponent(action)}`, { ...options, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, ...(options.headers || {}) } });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('The admin API returned a non-JSON response. Check that the deployed project includes the /api/admin function and Firebase server credentials.');
  }
  if (!response.ok) throw new Error(data.error || `Admin API returned ${response.status}.`);
  if (action === 'overview' && !data.metrics) throw new Error('The admin API response is missing overview metrics.');
  if (action === 'users' && !Array.isArray(data.users)) throw new Error('The admin API response is missing the user list.');
  if (action === 'events' && !Array.isArray(data.events)) throw new Error('The admin API response is missing security events.');
  return data;
}
export const getAdminOverview = () => call('overview');
export const getAdminUsers = () => call('users');
export const getAdminEvents = () => call('events');
export const setUserStatus = (uid, operation) => call('user-action', { method: 'POST', body: JSON.stringify({ uid, operation }) });
