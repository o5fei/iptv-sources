// 探测相关公共工具
export const DEFAULT_UA = 'Mozilla/5.0 (Linux; Android 6.0.1; MiTV4-ANSM0) ExoPlayerLib/2.18.1';

export function buildHeaders(item, extra = {}) {
  const headers = { 'User-Agent': (item && item.ua) || DEFAULT_UA, Accept: '*/*', ...extra };
  if (item && item.referer) headers.Referer = item.referer;
  if (item && item.origin) headers.Origin = item.origin;
  return headers;
}

export function itemByUrl(items) {
  const map = new Map();
  for (const it of items) if (!map.has(it.url)) map.set(it.url, it);
  return map;
}

export function hostOf(u) {
  try { return new URL(u).host; } catch { return '?'; }
}

export function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
