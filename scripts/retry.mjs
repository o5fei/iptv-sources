#!/usr/bin/env node
// 对首轮失败的 URL 做二轮宽松重试（更长超时），结果写入 check-retry.json
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const CHECK = path.join(ROOT, args.check || "check.json");
const OUT = args.out || 'check-retry.json';
const TIMEOUT = parseInt(args.timeout || '15000', 10);
const GLOBAL = parseInt(args.concurrency || '150', 10);
const HOST_LIMIT = parseInt(args.hostlimit || '4', 10);
const check = JSON.parse(fs.readFileSync(CHECK, 'utf8'));
const todo = Object.entries(check.results).filter(([, r]) => !r.ok && (r.status === 0 || r.status === 206)).map(([u]) => u);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hostOf = (u) => { try { return new URL(u).host; } catch { return '?'; } };

async function probe(url) {
  const t0 = Date.now();
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
    const r = await fetch(url, { redirect: 'follow', signal: ctrl.signal, headers: { Range: 'bytes=0-4095', 'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0.1; MiTV4-ANSM0) ExoPlayerLib/2.18.1', Accept: '*/*' } });
    clearTimeout(timer);
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    let body = Buffer.alloc(0);
    if (r.body) { const rd = r.body.getReader(); const { value } = await rd.read(); body = Buffer.from(value || []); try { await rd.cancel(); } catch {} }
    const head = body.toString('utf8', 0, 400);
    let ok = false, kind = '';
    if (r.status === 200 || r.status === 206) {
      if (head.includes('#EXTM3U') || head.includes('#EXTINF')) { ok = true; kind = 'm3u8'; }
      else if (/^(video\/|audio\/|application\/octet-stream|binary\/)/.test(ct) && body.length > 0) { ok = true; kind = ct; }
      else if (body.length > 0 && !/text\/html/i.test(ct) && /\.(ts|flv|mp4|mkv)/i.test(new URL(url).pathname)) { ok = true; kind = 'media'; }
    }
    return { ok, status: r.status, ct, kind, bytes: body.length, ms: Date.now() - t0, retry: 1 };
  } catch (e) { return { ok: false, status: 0, ct: '', kind: 'err:' + (e.name || 'error'), bytes: 0, ms: Date.now() - t0, retry: 1 }; }
}

const results = {};
const active = new Map();
let cursor = 0, done = 0;
async function worker() {
  while (done < todo.length) {
    let url = null, host = '';
    while (cursor < todo.length) {
      const u = todo[cursor]; const h = hostOf(u);
      if ((active.get(h) || 0) >= HOST_LIMIT) { cursor++; continue; }
      url = u; host = h; cursor++; break;
    }
    if (!url) { if (cursor >= todo.length) return; await sleep(80); continue; }
    active.set(host, (active.get(host) || 0) + 1);
    results[url] = await probe(url);
    active.set(host, active.get(host) - 1);
    done++;
    if (done % 500 === 0) console.error('retry', done, '/', todo.length);
  }
}
const t0 = Date.now();
await Promise.all(Array.from({ length: Math.min(GLOBAL, todo.length) }, worker));
const ok = Object.values(results).filter((r) => r.ok).length;
fs.writeFileSync(path.join(ROOT, OUT), JSON.stringify({ time: new Date().toISOString(), total: todo.length, ok, results }));
console.log('retried', todo.length, 'ok', ok, 'sec', ((Date.now() - t0) / 1000).toFixed(0));
