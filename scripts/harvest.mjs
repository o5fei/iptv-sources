#!/usr/bin/env node
// 按 scripts/sources.json 抓取公开仓库的 m3u 列表到 raw/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SOURCES = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/sources.json'), 'utf8'));
const TOKEN = process.env.GITHUB_TOKEN || (() => {
  try { return fs.readFileSync(path.join(process.env.HOME, '.config/ghx/token'), 'utf8').trim(); } catch { return ''; }
})();

const SKIP_RE = /(^|\/)(tests?|back|backup|backups|Invalid|archive|old|temp|tmp|node_modules|\.github)\//i;
const MAX_FILE = 8 * 1024 * 1024;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function gh(url) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url, { headers: { Authorization: `token ${TOKEN}`, Accept: 'application/vnd.github+json' } });
    if (r.status === 403 || r.status === 429) { await sleep(3000 * (i + 1)); continue; }
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return r.json();
  }
  throw new Error(`rate limited ${url}`);
}

async function download(url, dest) {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) return false;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length === 0 || buf.length > MAX_FILE) return false;
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, buf);
      return true;
    } catch { await sleep(1000); }
  }
  return false;
}

let total = 0;
for (const src of SOURCES) {
  let info, tree;
  try {
    info = await gh(`https://api.github.com/repos/${src.repo}`);
    tree = await gh(`https://api.github.com/repos/${src.repo}/git/trees/${info.default_branch}?recursive=1`);
  } catch (e) { console.error('skip', src.repo, e.message); continue; }
  const inc = new RegExp(src.include || '.');
  const files = (tree.tree || []).filter((x) => x.type === 'blob' && /\.(m3u|m3u8)$/i.test(x.path) && !SKIP_RE.test(x.path) && inc.test(x.path) && x.size > 200 && x.size < MAX_FILE);
  let ok = 0;
  for (const f of files) {
    const safe = f.path.replace(/[^\w.\-\u4e00-\u9fa5/]+/g, '_');
    const dest = path.join(ROOT, 'raw', src.repo.replace('/', '__'), safe);
    const url = `https://raw.githubusercontent.com/${src.repo}/${info.default_branch}/${f.path.split('/').map(encodeURIComponent).join('/')}`;
    if (await download(url, dest)) ok++;
  }
  total += ok;
  console.error(src.repo, 'files:', files.length, 'downloaded:', ok);
}
console.log('total files', total);
