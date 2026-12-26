#!/usr/bin/env node
// 港澳台 / 海外节目源专项复检：连续两次严格播放校验都通过才算可用
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { itemByUrl, sleep } from './lib/net.mjs';
import { verifyStream, withDeadline } from './lib/verify.mjs';
import { classifyItem, isJunk } from './catalog.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const CHECK = path.join(ROOT, args.check || 'check-merged.json');
const V2 = path.join(ROOT, args.v2 || 'verify2.json');
const ITEMS = path.join(ROOT, args.items || 'items.json');
const OUT = args.out || 'verify-overseas.json';
const GLOBAL = parseInt(args.concurrency || '60', 10);
const TIMEOUT = parseInt(args.timeout || '9000', 10);

const items = JSON.parse(fs.readFileSync(ITEMS, 'utf8'));
const ITEM = itemByUrl(items);
const check = JSON.parse(fs.readFileSync(CHECK, 'utf8'));
let v2 = null;
try { v2 = JSON.parse(fs.readFileSync(V2, 'utf8')); } catch {}

const targets = [];
for (const it of items) {
  const cr = check.results[it.url];
  if (!cr || !cr.ok) continue;
  const c = classifyItem(it);
  if (!['hmt', 'overseas'].includes(c.region.bucket)) continue;
  if (isJunk(it, c.name)) continue;
  if (v2 && v2.results[it.url] && !v2.results[it.url].ok) continue;
  if (cr.kind === 'm3u8' && v2 && v2.results[it.url] === undefined) continue;
  targets.push({ it, c });
}

const results = {};
let cursor = 0;
let done = 0;

async function worker() {
  while (cursor < targets.length) {
    const { it, c } = targets[cursor++];
    const kind = check.results[it.url].kind;
    const item = ITEM.get(it.url) || it;
    const first = await withDeadline(verifyStream(it.url, item, { kind, timeout: TIMEOUT, attempts: 1 }), TIMEOUT * 5);
    let second = { ok: false, stage: 'skipped' };
    if (first.ok) {
      await sleep(350);
      second = await withDeadline(verifyStream(it.url, item, { kind, timeout: TIMEOUT, attempts: 1 }), TIMEOUT * 5);
    }
    results[it.url] = {
      ok: !!(first.ok && second.ok),
      region: c.region.label,
      regionCode: c.region.countryCode,
      name: c.name,
      first, second,
    };
    done++;
    if (done % 100 === 0) console.error('overseas', done, '/', targets.length, 'ok', Object.values(results).filter((x) => x.ok).length);
  }
}

const t0 = Date.now();
await Promise.all(Array.from({ length: Math.min(GLOBAL, targets.length) }, worker));
const ok = Object.values(results).filter((r) => r.ok).length;
const byRegion = {};
for (const r of Object.values(results)) {
  const k = r.region;
  if (!byRegion[k]) byRegion[k] = { total: 0, ok: 0 };
  byRegion[k].total++;
  if (r.ok) byRegion[k].ok++;
}
fs.writeFileSync(path.join(ROOT, OUT), JSON.stringify({
  time: new Date().toISOString(), total: targets.length, ok, rule: 'two consecutive strict play checks', by_region: byRegion, results,
}));
console.log('overseas verified', targets.length, 'ok', ok, 'sec', ((Date.now() - t0) / 1000).toFixed(0));
