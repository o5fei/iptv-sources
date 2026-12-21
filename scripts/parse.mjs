#!/usr/bin/env node
// 解析 raw 目录下所有 m3u/m3u8 为统一条目 items.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const RAW = path.join(ROOT, 'raw');
const CJK = /[\u4e00-\u9fff]/;
const PRIV = /^https?:\/\/(10\.|127\.|0\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|239\.|localhost)/i;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(m3u|m3u8)$/i.test(e.name)) out.push(p);
  }
  return out;
}

function attr(line, key) {
  const m = line.match(new RegExp(`${key}="([^"]*)"`));
  return m ? m[1] : '';
}

const files = walk(RAW);
const items = [];
for (const file of files) {
  const rel = path.relative(ROOT, file);
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);
  let meta = null;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('#EXTINF')) {
      meta = {
        name: (line.includes(',') ? line.slice(line.lastIndexOf(',') + 1) : '').trim(),
        id: attr(line, 'tvg-id'),
        tvgName: attr(line, 'tvg-name'),
        logo: attr(line, 'tvg-logo'),
        group: attr(line, 'group-title'),
      };
      continue;
    }
    if (line.startsWith('#')) continue;
    if (/^(rtp|rtsp|udp|rtmp):\/\//i.test(line)) { meta = null; continue; }
    if (!/^https?:\/\//i.test(line)) continue;
    const m = meta || { name: '', id: '', tvgName: '', logo: '', group: '' };
    const name = (m.name || m.tvgName || '').trim();
    if (PRIV.test(line)) { meta = null; continue; }
    items.push({ name, id: m.id, tvgName: m.tvgName, logo: m.logo, group: m.group, url: line, file: rel });
    meta = null;
  }
}

// 只保留中文相关频道
const zh = items.filter((x) => CJK.test(x.name));
// URL 去重：同名同 URL 只留一条；记录每个 URL 对应的最佳名称
const byUrl = new Map();
for (const it of zh) {
  if (!byUrl.has(it.url)) byUrl.set(it.url, it);
}
const uniq = [...byUrl.values()];
fs.writeFileSync(path.join(ROOT, 'items-zh.json'), JSON.stringify(uniq));
fs.writeFileSync(path.join(ROOT, 'items-all.json'), JSON.stringify(items));
console.log('files', files.length, 'all', items.length, 'zh', zh.length, 'uniq-url(zh)', uniq.length);
