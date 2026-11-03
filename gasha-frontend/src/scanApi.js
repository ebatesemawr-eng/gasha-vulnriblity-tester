const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

async function call(path, options) {
  const res = await fetch(API + path, options);
  const data = await res.json();
  if (!res.ok || data.error) throw new Error(data.error || 'Request failed');
  return data;
}

const post = (path, body) =>
  call(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

export const startSpider = (url, options = {}) => post('/api/scan', { url, ...options });
export const startActive = (url) => post('/api/scan/active', { url });
export const stopScan = (params = {}) => post('/api/scan/stop', params);
export const getStatus = (params) =>
  call('/api/scan/status?' + new URLSearchParams(params));
export const getResults = (url) =>
  call('/api/scan/results?' + new URLSearchParams({ url }));
export const getNews = (params = {}) => {
  const query = new URLSearchParams();
  if (params.category && params.category !== 'All') query.set('category', params.category);
  if (params.search && params.search.trim()) query.set('search', params.search.trim());
  if (params.refresh) query.set('refresh', '1');
  const qs = query.toString();
  return call('/api/news' + (qs ? '?' + qs : ''));
};
