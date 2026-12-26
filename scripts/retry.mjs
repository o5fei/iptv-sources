#!/usr/bin/env node
// 对首轮失败的 URL 做二轮宽松重试（更长超时），结果写入 check-retry.json
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildHeaders, itemByUrl, hostOf as hOf, sleep as wait } from './lib/net.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const CHECK = path.join(ROOT, args.check || "check.json");
const OUT = args.out || 'check-retry.json';
const TIMEOUT = parseInt(args.timeout || '15000', 10);
const GLOBAL = parseInt(args.concurrency || '150', 10);
const HOST_LIMIT = parseInt(args.hostlimit || '8', 10);
const FAIL_STREAK = parseInt(args.failstreak || '50', 10);
const check = JSON.parse(fs.readFileSync(CHECK, 'utf8'));
const items = JSON.parse(fs.readFileSync(path.join(ROOT, args.items || 'items.json'), 'utf8'));
const ITEM = itemByUrl(items);
const failed = Object.entries(check.results).filter(([, r]) => !r.ok && (r.status === 0 || r.status === 206)).map(([u]) => u);
const unprobed = items.filter((it) => !check.results[it.url]).map((it) => it.url);
let todo = failed;
if (args.only === 'unprobed') todo = unprobed;
else if (args.only === 'livehosts') {
  // 只重试“同一主机已有成功线路”的失败项：高命中率，避免在整台已死主机上浪费时间
  const okHosts = new Set(Object.entries(check.results).filter(([, r]) => r.ok).map(([u]) => hOf(u)));
  todo = failed.filter((u) => okHosts.has(hOf(u)));
} else if (args.unprobed) todo = [...failed, ...unprobed];
console.error('todo', todo.length, 'failed', failed.length, 'unprobed', unprobed.length);
const sleep = wait;
const hostOf = hOf;

async function probe(url) {
  const t0 = Date.now();
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
    const r = await fetch(url, { redirect: 'follow', signal: ctrl.signal, headers: buildHeaders(ITEM.get(url) || {}, { Range: 'bytes=0-4095' }) });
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
const hostFail = new Map();
const hostDead = new Set();

// 按 host 分桶，轮询取任务；主机并发满时只跳过该主机，不丢弃 URL
const byHost = new Map();
for (const u of todo) {
  const h = hostOf(u);
  if (!byHost.has(h)) byHost.set(h, []);
  byHost.get(h).push(u);
}
const hosts = [...byHost.keys()];
let cursor = 0, remaining = todo.length, done = 0;
function take() {
  for (let n = 0; n < hosts.length; n++) {
    const h = hosts[(cursor++) % hosts.length];
    const q = byHost.get(h);
    if (!q.length) continue;
    if (hostDead.has(h)) { remaining -= q.length; q.length = 0; continue; }
    if ((active.get(h) || 0) >= HOST_LIMIT) continue;
    return { url: q.shift(), host: h };
  }
  return null;
}

async function worker() {
  while (remaining > 0) {
    const t = take();
    if (!t) { await sleep(50); continue; }
    const { url, host } = t;
    active.set(host, (active.get(host) || 0) + 1);
    const r = await probe(url);
    results[url] = r;
    active.set(host, (active.get(host) || 0) - 1);
    remaining--;
    done++;
    if (r.ok) hostFail.set(host, 0);
    else {
      const f = (hostFail.get(host) || 0) + 1;
      hostFail.set(host, f);
      if (f >= FAIL_STREAK) hostDead.add(host);
    }
    if (done % 500 === 0) console.error('retry', done, '/', todo.length, 'dead hosts', hostDead.size, 'ok', Object.values(results).filter((x) => x.ok).length);
  }
}
const t0 = Date.now();
await Promise.all(Array.from({ length: Math.min(GLOBAL, todo.length) }, worker));
const ok = Object.values(results).filter((r) => r.ok).length;
fs.writeFileSync(path.join(ROOT, OUT), JSON.stringify({ time: new Date().toISOString(), total: todo.length, ok, results }));
console.log('retried', todo.length, 'ok', ok, 'dead hosts', hostDead.size, 'sec', ((Date.now() - t0) / 1000).toFixed(0));
