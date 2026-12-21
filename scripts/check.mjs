#!/usr/bin/env node
// 对 items-zh.json 的 URL 做可用性探测（按主机分组调度 + 主机熔断）
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const items = JSON.parse(fs.readFileSync(path.join(ROOT, 'items-zh.json'), 'utf8'));
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const LIMIT = parseInt(args.limit || '0', 10);
const GLOBAL = parseInt(args.concurrency || '300', 10);
const HOST_LIMIT = parseInt(args.hostlimit || '8', 10);
const TIMEOUT = parseInt(args.timeout || '8000', 10);
const FAIL_STREAK = parseInt(args.failstreak || '25', 10);
const OUT = args.out || "check.json";

const todo = LIMIT ? items.slice(0, LIMIT) : items;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hostOf = (u) => { try { return new URL(u).host; } catch { return '?'; } };

// 按 host 分桶
const byHost = new Map();
for (const it of todo) {
  const h = hostOf(it.url);
  if (!byHost.has(h)) byHost.set(h, []);
  byHost.get(h).push(it);
}
const hosts = [...byHost.keys()].filter((h) => byHost.get(h).length);
const hostActive = new Map();
const hostFail = new Map();
const hostDead = new Set();
const results = new Map();
let remaining = todo.length;
let cursor = 0;

function take() {
  for (let n = 0; n < hosts.length; n++) {
    const h = hosts[(cursor++) % hosts.length];
    const q = byHost.get(h);
    if (!q.length) continue;
    if (hostDead.has(h)) { remaining -= q.length; q.length = 0; continue; }
    if ((hostActive.get(h) || 0) >= HOST_LIMIT) continue;
    return { it: q.shift(), host: h };
  }
  return null;
}

async function probe(it) {
  const t0 = Date.now();
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
    const r = await fetch(it.url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: {
        Range: 'bytes=0-2047',
        'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0.1; MiTV4-ANSM0) ExoPlayerLib/2.18.1',
        Accept: '*/*',
      },
    });
    clearTimeout(timer);
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    const clen = parseInt(r.headers.get('content-length') || '0', 10);
    let body = Buffer.alloc(0);
    if (r.body) {
      const reader = r.body.getReader();
      let got = 0;
      while (got < 2048) {
        const { done, value } = await reader.read();
        if (done) break;
        body = Buffer.concat([body, Buffer.from(value)]);
        got += value.length;
      }
      try { await reader.cancel(); } catch {}
    }
    const head = body.toString('utf8', 0, 400);
    let ok = false, kind = '';
    if (r.status === 200 || r.status === 206) {
      if (head.includes('#EXTM3U') || head.includes('#EXTINF')) { ok = true; kind = 'm3u8'; }
      else if (/^(video\/|audio\/|application\/octet-stream|binary\/)/.test(ct) && (body.length > 0 || clen > 0)) { ok = true; kind = ct; }
      else if (body.length > 0 && !/text\/html/i.test(ct) && /\.(ts|flv|mp4|mkv)/i.test(new URL(it.url).pathname)) { ok = true; kind = 'media'; }
    }
    return { ok, status: r.status, ct, kind, bytes: body.length, ms: Date.now() - t0 };
  } catch (e) {
    return { ok: false, status: 0, ct: '', kind: 'err:' + (e.name || 'error'), bytes: 0, ms: Date.now() - t0 };
  }
}

async function worker() {
  while (remaining > 0) {
    const t = take();
    if (!t) { await sleep(80); continue; }
    const { it, host } = t;
    hostActive.set(host, (hostActive.get(host) || 0) + 1);
    const rec = await probe(it);
    hostActive.set(host, hostActive.get(host) - 1);
    results.set(it.url, rec);
    remaining--;
    if (rec.ok) hostFail.set(host, 0);
    else {
      const f = (hostFail.get(host) || 0) + 1;
      hostFail.set(host, f);
      if (f >= FAIL_STREAK) hostDead.add(host);
    }
    if (results.size % 500 === 0) console.error('done', results.size, '/', todo.length);
  }
}

const t0 = Date.now();
await Promise.all(Array.from({ length: Math.min(GLOBAL, todo.length) }, worker));
const out = { time: new Date().toISOString(), total: todo.length, probed: results.size, ok: 0, hostsDead: [...hostDead], results: {} };
for (const [u, r] of results) { out.results[u] = r; if (r.ok) out.ok++; }
fs.writeFileSync(path.join(ROOT, OUT), JSON.stringify(out));
console.log('probed', results.size, 'ok', out.ok, 'dead hosts', hostDead.size, 'sec', ((Date.now() - t0) / 1000).toFixed(0));
