#!/usr/bin/env node
// 合并首轮探测与二轮重试结果
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'check.json'), 'utf8'));
try {
  const rt = JSON.parse(fs.readFileSync(path.join(ROOT, 'check-retry.json'), 'utf8'));
  let added = 0;
  for (const [u, r] of Object.entries(rt.results)) {
    if (r.ok && !(base.results[u] && base.results[u].ok)) { base.results[u] = r; added++; }
  }
  console.error('merged ok added', added);
} catch { console.error('no retry file'); }
base.ok = Object.values(base.results).filter((r) => r.ok).length;
base.probed = Object.keys(base.results).length;
base.time = new Date().toISOString();
fs.writeFileSync(path.join(ROOT, 'check-merged.json'), JSON.stringify(base));
console.log('total ok', base.ok, 'probed', base.probed);
