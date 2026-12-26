#!/usr/bin/env node
// 合并首轮探测与二轮/补充重试结果
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const base = JSON.parse(fs.readFileSync(path.join(ROOT, args.check || 'check.json'), 'utf8'));
const files = (args.retry || 'check-retry.json,check-retry-failed.json').split(',');
let added = 0;
for (const f of files) {
  let rt;
  try { rt = JSON.parse(fs.readFileSync(path.join(ROOT, f.trim()), 'utf8')); } catch { continue; }
  for (const [u, r] of Object.entries(rt.results || {})) {
    if (r.ok && !(base.results[u] && base.results[u].ok)) { base.results[u] = r; added++; }
  }
}
base.ok = Object.values(base.results).filter((r) => r.ok).length;
base.probed = Object.keys(base.results).length;
base.time = new Date().toISOString();
fs.writeFileSync(path.join(ROOT, args.out || 'check-merged.json'), JSON.stringify(base));
console.log('merged ok added', added, 'total ok', base.ok, 'probed', base.probed);
