#!/usr/bin/env node
// 二级验证：HLS 取到子列表并校验首个媒体分片（TS/fMP4/音视频字节），直链取首段字节
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { itemByUrl } from './lib/net.mjs';
import { verifyStream, withDeadline } from './lib/verify.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const CHECK = path.join(ROOT, args.check || 'check-merged.json');
const ITEMS = path.join(ROOT, args.items || 'items.json');
const OUT = args.out || 'verify2.json';
const LIMIT = parseInt(args.limit || '0', 10);
const GLOBAL = parseInt(args.concurrency || '150', 10);
const TIMEOUT = parseInt(args.timeout || '8000', 10);
const ATTEMPTS = parseInt(args.attempts || '2', 10);

const items = JSON.parse(fs.readFileSync(ITEMS, 'utf8'));
const ITEM = itemByUrl(items);
const check = JSON.parse(fs.readFileSync(CHECK, 'utf8'));

const targets = Object.entries(check.results)
  .filter(([, r]) => r.ok && (/m3u8/i.test(r.kind || '') || /^(video\/|audio\/|application\/octet-stream|binary\/|media)/.test(r.kind || '')))
  .map(([u]) => u);
const todo = LIMIT ? targets.slice(0, LIMIT) : targets;
const results = {};
let cursor = 0;
let done = 0;

async function worker() {
  while (cursor < todo.length) {
    const u = todo[cursor++];
    const item = ITEM.get(u) || {};
    const kind = check.results[u].kind;
    const r = await withDeadline(
      verifyStream(u, item, { kind, timeout: TIMEOUT, attempts: ATTEMPTS }),
      TIMEOUT * 6,
    );
    results[u] = r;
    done++;
    if (done % 200 === 0) console.error('verify2', done, '/', todo.length, 'ok', Object.values(results).filter((x) => x.ok).length);
  }
}

const t0 = Date.now();
await Promise.all(Array.from({ length: Math.min(GLOBAL, todo.length) }, worker));
const ok = Object.values(results).filter((r) => r.ok).length;
fs.writeFileSync(path.join(ROOT, OUT), JSON.stringify({ time: new Date().toISOString(), total: todo.length, ok, strict: true, results }));
console.log('verified', todo.length, 'ok', ok, 'sec', ((Date.now() - t0) / 1000).toFixed(0));
