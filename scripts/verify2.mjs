#!/usr/bin/env node
// 二级验证：m3u8 取子列表并下载首个 ts 分片头部
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const CHECK = path.join(ROOT, args.check || "check.json");
const OUT = args.out || 'verify2.json';
const LIMIT = parseInt(args.limit || '0', 10);
const GLOBAL = parseInt(args.concurrency || '150', 10);
const TIMEOUT = parseInt(args.timeout || '8000', 10);
const check = JSON.parse(fs.readFileSync(CHECK, 'utf8'));

const targets = Object.entries(check.results).filter(([, r]) => r.ok && (r.kind === 'm3u8' || r.kind === 'video/x-flv')).map(([u]) => u);
const todo = LIMIT ? targets.slice(0, LIMIT) : targets;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function readLimited(r, max) {
  const rd = r.body.getReader();
  const chunks = [];
  let got = 0;
  try {
    while (got < max) {
      const { done, value } = await rd.read();
      if (done) break;
      chunks.push(Buffer.from(value));
      got += value.length;
    }
  } catch {}
  try { await rd.cancel(); } catch {}
  return Buffer.concat(chunks).toString('utf8', 0, max);
}

async function getText(url, bytes = 65536) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    const r = await fetch(url, { redirect: 'follow', signal: ctrl.signal, headers: { 'User-Agent': 'ExoPlayerLib/2.18.1', Accept: '*/*' } });
    if (!r.ok) return { status: r.status, text: '' };
    return { status: r.status, text: await readLimited(r, bytes) };
  } catch (e) { return { status: 0, text: '', err: e.name }; }
  finally { clearTimeout(timer); }
}

async function probeHead(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    const r = await fetch(url, { redirect: 'follow', signal: ctrl.signal, headers: { 'User-Agent': 'ExoPlayerLib/2.18.1', Range: 'bytes=0-4095' } });
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    let len = 0;
    if (r.body) { const rd = r.body.getReader(); const { value } = await rd.read(); len = value ? value.length : 0; try { await rd.cancel(); } catch {} }
    return { ok: (r.status === 200 || r.status === 206) && len > 0, status: r.status, ct, len };
  } catch (e) { return { ok: false, status: 0, ct: '', len: 0, err: e.name }; }
  finally { clearTimeout(timer); }
}

const abs = (base, rel) => { try { return new URL(rel, base).href; } catch { return rel; } };

async function verifyInner(url) {
  try {
    const first = await getText(url);
    if (first.status !== 200 || !first.text.includes('#EXTM3U')) return { ok: false, stage: 'index', status: first.status };
    let media = first.text;
    // 主列表：取第一条子列表
    const subLine = media.split(/\r?\n/).map((l) => l.trim()).find((l) => l && !l.startsWith('#'));
    if (first.text.includes('#EXT-X-STREAM-INF') && subLine) {
      const sub = await getText(abs(url, subLine));
      if (sub.status !== 200 || !sub.text.includes('#EXTINF')) return { ok: false, stage: 'sub', status: sub.status };
      media = sub.text;
    }
    const seg = media.split(/\r?\n/).map((l) => l.trim()).find((l) => l && !l.startsWith('#'));
    if (!seg) return { ok: false, stage: 'seg-missing' };
    const h = await probeHead(abs(url, seg));
    return { ok: h.ok, stage: 'seg', segStatus: h.status, ct: h.ct, bytes: h.len };
  } catch (e) { return { ok: false, stage: 'err', err: e.name }; }
}

const verify = (u) => Promise.race([verifyInner(u), new Promise((res) => setTimeout(() => res({ ok: false, stage: 'timeout' }), TIMEOUT * 4))]);
const results = {};
let cursor = 0;
async function worker() {
  while (cursor < todo.length) {
    const u = todo[cursor++];
    results[u] = await verify(u);
  }
}
const t0 = Date.now();
await Promise.all(Array.from({ length: Math.min(GLOBAL, todo.length) }, worker));
const ok = Object.values(results).filter((r) => r.ok).length;
fs.writeFileSync(path.join(ROOT, OUT), JSON.stringify({ time: new Date().toISOString(), total: todo.length, ok, results }));
console.log('verified', todo.length, 'ok', ok, 'sec', ((Date.now() - t0) / 1000).toFixed(0));
