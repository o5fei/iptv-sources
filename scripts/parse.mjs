#!/usr/bin/env node
// 解析 raw 目录下所有 m3u/m3u8 为统一条目 items.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const RAW = path.join(ROOT, 'raw');
const CJK = /[\u4e00-\u9fff]/;
const PRIV = /^https?:\/\/(10\.|127\.|0\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|239\.|localhost)/i;
const BAD_URL = /(Meroser\.mp4|rtmp_live_demo|\/demo\.(?:mp4|flv|m3u8)|placeholder|nosignal)/i;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(m3u|m3u8)$/i.test(e.name)) out.push(p);
  }
  return out;
}

function attr(line, key) {
  const m = line.match(new RegExp(`${key}="([^"]*)"`, 'i'));
  return m ? m[1] : '';
}

function parsePipeOptions(raw) {
  const idx = raw.indexOf('|');
  if (idx < 0) return { url: raw, headers: {} };
  const url = raw.slice(0, idx);
  const opts = raw.slice(idx + 1);
  const headers = {};
  for (const part of opts.split('&')) {
    const [k, ...v] = part.split('=');
    const val = v.join('=');
    const key = (k || '').toLowerCase();
    if (key === 'user-agent') headers.ua = val;
    else if (key === 'referer' || key === 'referrer') headers.referer = val;
    else if (key === 'origin') headers.origin = val;
  }
  return { url, headers };
}

function nameScore(it) {
  let s = 0;
  if (CJK.test(it.name)) s += 100;
  s += Math.min(40, it.name.length);
  if (it.id) s += 3;
  if (it.logo) s += 2;
  if (it.country) s += 2;
  return s;
}

const files = walk(RAW);
const items = [];
for (const file of files) {
  const rel = path.relative(ROOT, file);
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);
  let meta = null;
  let opts = {};
  let extGroup = '';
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
        country: attr(line, 'tvg-country'),
        language: attr(line, 'tvg-language'),
      };
      continue;
    }
    if (line.startsWith('#EXTVLCOPT:')) {
      const body = line.slice('#EXTVLCOPT:'.length);
      const [k, ...v] = body.split('=');
      const val = v.join('=').trim();
      const key = k.trim().toLowerCase();
      if (key === 'http-user-agent') opts.ua = val;
      else if (key === 'http-referrer' || key === 'http-referer') opts.referer = val;
      else if (key === 'http-origin') opts.origin = val;
      continue;
    }
    if (line.startsWith('#EXTGRP:')) { extGroup = line.slice('#EXTGRP:'.length).trim(); continue; }
    if (line.startsWith('#')) continue;
    if (/^(rtp|rtsp|udp|rtmp):\/\//i.test(line)) { meta = null; opts = {}; extGroup = ''; continue; }
    if (!/^https?:\/\//i.test(line)) continue;
    const { url: cleanUrl, headers: pipeHeaders } = parsePipeOptions(line.trim());
    if (!/^https?:\/\//i.test(cleanUrl)) { meta = null; opts = {}; extGroup = ''; continue; }
    const m = meta || { name: '', id: '', tvgName: '', logo: '', group: '', country: '', language: '' };
    const display = (m.name || '').trim();
    const tvg = (m.tvgName || '').trim();
    // tvg-name 往往比逗号后的显示名更具体（如 tvg-name="上海新闻综合", 显示名="新闻综合"）
    let name = display || tvg;
    if (tvg && display && tvg.length > display.length && tvg.includes(display)) name = tvg;
    if (PRIV.test(cleanUrl) || BAD_URL.test(cleanUrl)) { meta = null; opts = {}; extGroup = ''; continue; }
    if (!name) { meta = null; opts = {}; extGroup = ''; continue; }
    const it = {
      name, id: m.id, tvgName: m.tvgName, logo: m.logo,
      group: m.group || extGroup, country: m.country, language: m.language,
      url: cleanUrl, file: rel,
    };
    const h = { ...opts, ...pipeHeaders };
    if (h.ua) it.ua = h.ua;
    if (h.referer) it.referer = h.referer;
    if (h.origin) it.origin = h.origin;
    items.push(it);
    meta = null; opts = {}; extGroup = '';
  }
}

// URL 去重：同 URL 保留名称质量最好的一条（中文名、信息更完整优先）
const byUrl = new Map();
for (const it of items) {
  const prev = byUrl.get(it.url);
  if (!prev || nameScore(it) > nameScore(prev)) byUrl.set(it.url, it);
}
const uniq = [...byUrl.values()];
fs.writeFileSync(path.join(ROOT, 'items.json'), JSON.stringify(uniq));
console.log('files', files.length, 'entries', items.length, 'uniq-url', uniq.length, 'cjk', uniq.filter((x) => CJK.test(x.name)).length);
