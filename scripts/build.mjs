#!/usr/bin/env node
// 用公开源生成 dist 播放列表：国家/省/市 + 类型双维度，浙江移动 CDN 优先
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  classifyItem, isJunk, TYPE_LABELS, TYPE_ORDER, regionRank, typeRank,
  PROVINCE_ORDER_LIST,
} from './catalog.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const CHECK = path.join(ROOT, args.check || 'check-merged.json');
const ITEMS = path.join(ROOT, args.items || 'items.json');
const V2FILE = path.join(ROOT, args.v2 || 'verify2.json');
const V3FILE = path.join(ROOT, args.overseas || 'verify-overseas.json');
const MAX_PER_CHANNEL = parseInt(args.max || '1', 10);
const BAD_URL_RE = /(Meroser\.mp4|rtmp_live_demo|\/demo\.(?:mp4|flv|m3u8)|placeholder|nosignal)/i;

const items = JSON.parse(fs.readFileSync(ITEMS, 'utf8'));
const check = JSON.parse(fs.readFileSync(CHECK, 'utf8'));
let v2 = null, v3 = null;
try { v2 = JSON.parse(fs.readFileSync(V2FILE, 'utf8')); } catch {}
try { v3 = JSON.parse(fs.readFileSync(V3FILE, 'utf8')); } catch {}
const v2ok = v2 ? new Set(Object.entries(v2.results).filter(([, r]) => r.ok).map(([u]) => u)) : null;
const v3ok = v3 ? new Set(Object.entries(v3.results).filter(([, r]) => r.ok).map(([u]) => u)) : null;

const LEGACY = ['cctv', 'satellite', 'local', 'hktw', 'movie', 'sports', 'music', 'kids', 'news', 'opera', 'radio', 'other'];
const LEGACY_TITLE = {
  cctv: '央视', satellite: '卫视', local: '地方台', hktw: '港澳台', movie: '影视剧场',
  sports: '体育', music: '音乐', kids: '少儿', news: '新闻财经', opera: '戏曲曲艺',
  radio: '广播', other: '其他',
};

// ---------- 打分：浙江移动 CDN 绝对优先 ----------
const ZJ_MOBILE_RE = /(^|\.)zj\.chinamobile\.com$/i;
const CMCC_RE = /(^|\.)chinamobile\.com$/i;
const CMCC_GENERIC_RE = /(^|\.)cmcc\.com$/i;
const ZJ_LOCAL_RE = /(^|\.)(cztvcloud\.com|cztv\.com|zjstv\.com|zjol\.com\.cn)$/i;

export function hostnameOf(u) {
  try { return new URL(u).hostname.toLowerCase(); } catch { return ''; }
}
function isZjMobileHost(host) { return ZJ_MOBILE_RE.test(host); }
function urlPriority(u, host) {
  // 浙江移动 CDN 的域名可能出现在 host，也可能出现在 IP 源的路径里
  if (ZJ_MOBILE_RE.test(host) || /zj\.chinamobile\.com/i.test(u)) return 10000;
  if (CMCC_RE.test(host)) return 2000;
  if (CMCC_GENERIC_RE.test(host)) return 1000;
  if (ZJ_LOCAL_RE.test(host)) return 200;
  return 0;
}
function urlScore(u, cr) {
  const host = hostnameOf(u);
  let s = urlPriority(u, host);
  if (/^https:/i.test(u)) s += 50;
  if (/\.m3u8(\?|$)/i.test(u)) s += 20;
  s -= Math.min(40, (cr && cr.ms || 0) / 250);
  return s;
}

// ---------- 聚合 ----------
const channels = new Map();
let usableEntries = 0;
for (const it of items) {
  if (BAD_URL_RE.test(it.url)) continue;
  const cr = check.results[it.url];
  if (!cr || !cr.ok) continue;
  const kind = cr.kind || '';
  if (v2) {
    const vr = v2.results[it.url];
    if (/m3u8|video\/|audio\/|application\/octet-stream|binary\/|media/i.test(kind)) {
      if (!vr || !vr.ok) continue;
    } else if (vr && !vr.ok) continue;
  }
  const c = classifyItem(it);
  if (!c.name || isJunk(it, c.name)) continue;
  if (v3 && ['hmt', 'overseas'].includes(c.region.bucket) && !v3ok.has(it.url)) continue;

  usableEntries++;
  const key = `${c.name}|${c.region.label}`;
  let ch = channels.get(key);
  if (!ch) {
    ch = {
      name: c.name, region: c.region, type: c.type, typeLabel: c.typeLabel, legacyGroup: c.legacyGroup,
      satellite: c.satellite, tags: new Set(c.tags), logos: new Set(), ids: new Set(),
      urls: new Map(),
    };
    channels.set(key, ch);
  } else if (ch.type === 'radio' && c.type !== 'radio') {
    // 同名同地区同时有伴音和视频线路时，频道类型以视频为准
    ch.type = c.type;
    ch.typeLabel = c.typeLabel;
    ch.legacyGroup = c.legacyGroup;
  }
  ch.satellite = ch.satellite || c.satellite;
  for (const t of c.tags) ch.tags.add(t);
  if (it.logo && !/your_logo|example|\{\{/i.test(it.logo)) ch.logos.add(it.logo);
  if (it.id) ch.ids.add(it.id);
  if (!ch.urls.has(it.url)) ch.urls.set(it.url, { cr, radio: c.type === 'radio' || /\/audio\/|_audio\/|audio\.m3u8/i.test(it.url) });
}

// 选线：每个频道只保留最稳一条，浙江移动 CDN 优先
const list = [...channels.values()];
for (const ch of list) {
  let entries = [...ch.urls.entries()];
  if (ch.type !== 'radio') {
    // 电视频道不要选中纯音频伴音线路
    const video = entries.filter(([, e]) => !e.radio);
    if (video.length) entries = video;
  }
  const ranked = entries
    .map(([url, e]) => ({ url, cr: e.cr, score: urlScore(url, e.cr), host: hostnameOf(url) }))
    .sort((a, b) => b.score - a.score || (a.cr.ms || 0) - (b.cr.ms || 0));
  const selected = ranked.slice(0, MAX_PER_CHANNEL);
  ch.selected = selected;
  ch.urls = selected.map((x) => x.url);
  ch.best = selected[0];
  ch.isZjMobile = !!(ch.best && (isZjMobileHost(ch.best.host) || /zj\.chinamobile\.com/i.test(ch.best.url)));
  ch.urlCount = ranked.length;
  ch.logo = [...ch.logos][0] || '';
  ch.id = [...ch.ids][0] || '';
}

// 同名不同地区的频道加地区前缀，避免播放器里重名
const nameCount = new Map();
for (const ch of list) nameCount.set(ch.name, (nameCount.get(ch.name) || 0) + 1);
function shortRegion(r) {
  if (r.city) return r.city;
  if (r.province && r.province !== '其他') return r.province;
  if (r.countryCode === 'HK') return '香港';
  if (r.countryCode === 'MO') return '澳门';
  if (r.countryCode === 'TW') return '台湾';
  if (r.countryCode === 'HMT') return '港澳台';
  if (r.countryCode !== 'CN') return r.country;
  return '';
}
for (const ch of list) {
  let dn = ch.name;
  if (nameCount.get(ch.name) > 1) {
    const pre = shortRegion(ch.region);
    if (pre && !dn.startsWith(pre)) dn = `${pre}${dn}`;
  }
  ch.displayName = dn;
}

function cmpRegion(a, b) {
  return (regionRank(a.region) - regionRank(b.region)) || a.region.label.localeCompare(b.region.label, 'zh');
}
function cmpChannelName(a, b) { return a.displayName.localeCompare(b.displayName, 'zh'); }
function sortByRegion(chs) {
  return [...chs].sort((a, b) => cmpRegion(a, b) || (typeRank(a.type) - typeRank(b.type)) || cmpChannelName(a, b));
}
function sortByType(chs) {
  return [...chs].sort((a, b) => (typeRank(a.type) - typeRank(b.type)) || cmpRegion(a, b) || cmpChannelName(a, b));
}
// 电视频道七类：央视 / 省级卫视 / 港澳 / 台湾 / 地方台（按省）/ 海外（按国家）/ 其他
const PSEUDO_COUNTRIES = new Set(['EU', 'AFR', 'INT', 'HMT']);
function categoryOf(c) {
  if (c.type === 'radio') return 'radio';
  if (c.region.national === 'cctv') return 'cctv';
  if (c.region.countryCode === 'HK' || c.region.countryCode === 'MO') return 'hkmo';
  if (c.region.countryCode === 'TW') return 'tw';
  if (c.region.countryCode === 'CN' && c.satellite && c.region.province) return 'satellite';
  if (c.region.countryCode === 'CN' && c.region.explicit && c.region.province) return 'local';
  if (c.region.explicit && !['CN', 'HK', 'MO', 'TW'].includes(c.region.countryCode) && !PSEUDO_COUNTRIES.has(c.region.countryCode)) return 'overseas';
  return 'other';
}
const CATEGORY_ORDER = { cctv: 0, satellite: 1, hkmo: 2, tw: 3, local: 4, overseas: 5, other: 6, radio: 7 };
function categoryGroup(c) {
  switch (categoryOf(c)) {
    case 'cctv': return '央视';
    case 'satellite': return '省级卫视';
    case 'hkmo': return '港澳';
    case 'tw': return '台湾';
    case 'local': return `地方台·${c.region.province}`;
    case 'overseas': return `海外·${c.region.country}`;
    case 'other': return '其他';
    default: return '广播';
  }
}
function provinceIndex(prov) {
  const i = PROVINCE_ORDER_LIST.indexOf(prov);
  return i < 0 ? 99 : i;
}
function sortForCategory(chs) {
  return [...chs].sort((a, b) => {
    const ca = categoryOf(a), cb = categoryOf(b);
    if (ca !== cb) return CATEGORY_ORDER[ca] - CATEGORY_ORDER[cb];
    if (ca === 'cctv') return cctvNo(a.name) - cctvNo(b.name) || cmpChannelName(a, b);
    if (ca === 'satellite') return provinceIndex(a.region.province) - provinceIndex(b.region.province) || cmpChannelName(a, b);
    if (ca === 'local') return provinceIndex(a.region.province) - provinceIndex(b.region.province) || cmpRegion(a, b) || (typeRank(a.type) - typeRank(b.type)) || cmpChannelName(a, b);
    if (ca === 'overseas') return a.region.country.localeCompare(b.region.country, 'zh') || (typeRank(a.type) - typeRank(b.type)) || cmpChannelName(a, b);
    if (ca === 'other') return (typeRank(a.type) - typeRank(b.type)) || cmpChannelName(a, b);
    if (ca === 'radio') return cmpRegion(a, b) || cmpChannelName(a, b);
    return (typeRank(a.type) - typeRank(b.type)) || cmpChannelName(a, b);
  });
}
function regionGroupLabel(c) {
  if (c.region.explicit) return c.region.label;
  return c.region.countryCode === 'INT' ? '海外·国际' : '无明确地区';
}
function sortByName(chs) {
  return [...chs].sort((a, b) => cmpChannelName(a, b));
}
function cctvNo(name) { const m = name.match(/^CCTV(\d+)/); return m ? Number(m[1]) : (/^CGTN/.test(name) ? 100 : 99); }

function escAttr(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/[\r\n]/g, ' '); }
function render(chs, groupFn) {
  const lines = ['#EXTM3U'];
  for (const ch of chs) {
    const attrs = [`tvg-name="${escAttr(ch.displayName)}"`];
    if (ch.id) attrs.push(`tvg-id="${escAttr(ch.id)}"`);
    if (ch.logo) attrs.push(`tvg-logo="${escAttr(ch.logo)}"`);
    const cc = ch.region.countryCode === 'HMT' ? 'CN' : ch.region.countryCode;
    if (cc) attrs.push(`tvg-country="${escAttr(cc)}"`);
    attrs.push(`group-title="${escAttr(groupFn(ch))}"`);
    lines.push(`#EXTINF:-1 ${attrs.join(' ')},${escAttr(ch.displayName)}`);
    lines.push(ch.urls[0]);
  }
  return lines.join('\n') + '\n';
}

// ---------- 输出 ----------
const OUT = path.join(ROOT, 'dist');
fs.mkdirSync(OUT, { recursive: true });
for (const d of ['regions', 'types', 'priority', 'categories']) fs.rmSync(path.join(OUT, d), { recursive: true, force: true });
for (const d of ['regions/cn', 'regions/overseas', 'types', 'priority', 'categories/local', 'categories/overseas']) fs.mkdirSync(path.join(OUT, d), { recursive: true });

const written = [];
function writePlaylist(rel, chs, groupFn) {
  if (!chs.length) return;
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, render(chs, groupFn));
  written.push({ file: rel, channels: chs.length });
}

const tvList = list.filter((c) => c.type !== 'radio');
const radioChannels = list.filter((c) => c.type === 'radio');

// 主列表：电视频道七类；广播不放在里面
writePlaylist('all.m3u', sortForCategory(tvList), categoryGroup);
writePlaylist('all-by-type.m3u', sortByType(tvList), (c) => c.typeLabel || TYPE_LABELS[c.type]);

// 兼容旧文件（广播只在 radio.m3u）
for (const g of LEGACY) {
  let chs = list.filter((c) => c.legacyGroup === g);
  if (g === 'cctv') chs = [...chs].sort((a, b) => cctvNo(a.name) - cctvNo(b.name) || a.name.localeCompare(b.name));
  else chs = sortByName(chs);
  if (!chs.length) fs.writeFileSync(path.join(OUT, `${g}.m3u`), '#EXTM3U\n');
  else writePlaylist(`${g}.m3u`, chs, () => LEGACY_TITLE[g]);
}

// 地区明细：只放有明确地区的电视频道
const mainland = tvList.filter((c) => c.region.bucket === 'mainland' && c.region.explicit);
writePlaylist('regions/cn.m3u', sortByRegion(mainland), (c) => c.region.label);

const byProvince = new Map();
for (const c of mainland) {
  if (!c.region.province || c.region.province === '其他') continue;
  const slug = c.region.slug || '';
  const pslug = slug.split('/')[0];
  if (!pslug) continue;
  if (!byProvince.has(pslug)) byProvince.set(pslug, { name: c.region.province, slug: pslug, channels: [], cities: new Map() });
  const p = byProvince.get(pslug);
  p.channels.push(c);
  if (c.region.city && c.region.slug.includes('/')) {
    const cslug = c.region.slug.split('/')[1];
    if (!p.cities.has(cslug)) p.cities.set(cslug, { name: c.region.city, slug: cslug, channels: [] });
    p.cities.get(cslug).channels.push(c);
  }
}
for (const p of byProvince.values()) {
  const pchs = sortByRegion(p.channels);
  const multiCity = new Set(pchs.map((c) => c.region.label)).size > 1;
  writePlaylist(`regions/cn/${p.slug}.m3u`, pchs, multiCity ? (c) => c.region.label : (c) => c.typeLabel);
  for (const city of p.cities.values()) {
    writePlaylist(`regions/cn/${p.slug}/${city.slug}.m3u`, sortByType(city.channels), (c) => c.typeLabel);
  }
}

// 港澳台明细
for (const [code, slug] of [['HK', 'hk'], ['MO', 'mo'], ['TW', 'tw'], ['HMT', 'hmt']]) {
  const chs = tvList.filter((c) => c.region.countryCode === code && c.region.explicit);
  if (chs.length) writePlaylist(`regions/${slug}.m3u`, sortByType(chs), (c) => c.typeLabel);
  else fs.writeFileSync(path.join(OUT, `regions/${slug}.m3u`), '#EXTM3U\n');
}

// 海外明细：只按真实国家，不把“欧洲/非洲/国际”当成国家
const overseas = tvList.filter((c) => categoryOf(c) === 'overseas');
if (overseas.length) {
  writePlaylist('regions/overseas.m3u', sortByRegion(overseas), (c) => c.region.label);
  const byCountry = new Map();
  for (const c of overseas) {
    if (!byCountry.has(c.region.slug)) byCountry.set(c.region.slug, []);
    byCountry.get(c.region.slug).push(c);
  }
  for (const [slug, chs] of byCountry) writePlaylist(`regions/overseas/${slug}.m3u`, sortByType(chs), (c) => c.typeLabel);
}

// 电视频道七类
const catMap = new Map();
for (const c of tvList) {
  const k = categoryOf(c);
  if (!catMap.has(k)) catMap.set(k, []);
  catMap.get(k).push(c);
}
function writeCategory(key, rel) {
  const chs = sortForCategory(catMap.get(key) || []);
  if (chs.length) writePlaylist(rel, chs, categoryGroup);
  else fs.writeFileSync(path.join(OUT, rel), '#EXTM3U\n');
}
writeCategory('cctv', 'categories/cctv.m3u');
writeCategory('satellite', 'categories/satellite.m3u');
writeCategory('hkmo', 'categories/hkmo.m3u');
writeCategory('tw', 'categories/tw.m3u');
writeCategory('local', 'categories/local.m3u');
writeCategory('overseas', 'categories/overseas.m3u');
writeCategory('other', 'categories/other.m3u');

// 地方台按省拆分
const localByProvince = new Map();
for (const c of catMap.get('local') || []) {
  const pslug = (c.region.slug || '').split('/')[0];
  if (!pslug) continue;
  if (!localByProvince.has(pslug)) localByProvince.set(pslug, []);
  localByProvince.get(pslug).push(c);
}
for (const [slug, chs] of localByProvince) {
  writePlaylist(`categories/local/${slug}.m3u`, sortForCategory(chs), (c) => `地方台·${c.region.province}`);
}

// 海外按国家拆分
const overseasByCountry = new Map();
for (const c of catMap.get('overseas') || []) {
  if (!overseasByCountry.has(c.region.slug)) overseasByCountry.set(c.region.slug, []);
  overseasByCountry.get(c.region.slug).push(c);
}
for (const [slug, chs] of overseasByCountry) {
  writePlaylist(`categories/overseas/${slug}.m3u`, sortForCategory(chs), (c) => `海外·${c.region.country}`);
}

// 类型明细（广播在 types/radio.m3u 单独存在）
const byType = new Map();
for (const c of list) {
  if (!byType.has(c.type)) byType.set(c.type, []);
  byType.get(c.type).push(c);
}
for (const t of TYPE_ORDER) {
  const chs = byType.get(t);
  if (!chs) continue;
  writePlaylist(`types/${t}.m3u`, sortByRegion(chs), regionGroupLabel);
}

// 浙江移动 CDN 优先清单：电视与广播分开
const zjList = sortByRegion(list.filter((c) => c.isZjMobile && c.type !== 'radio'));
const zjRadio = sortByRegion(list.filter((c) => c.isZjMobile && c.type === 'radio'));
writePlaylist('priority/zhejiang-mobile.m3u', zjList, (c) => c.region.label);
if (zjRadio.length) writePlaylist('priority/zhejiang-mobile-radio.m3u', zjRadio, (c) => c.region.label);
else fs.writeFileSync(path.join(OUT, 'priority/zhejiang-mobile-radio.m3u'), '#EXTM3U\n');

// ---------- 数据统计 ----------
const byGroup = Object.fromEntries(LEGACY.map((g) => [g, list.filter((c) => c.legacyGroup === g).length]));
const typeStats = Object.fromEntries(TYPE_ORDER.map((t) => [t, {
  label: TYPE_LABELS[t], channels: (byType.get(t) || []).length,
  file: (byType.get(t) || []).length ? `types/${t}.m3u` : null,
}]).filter(([, v]) => v.channels > 0));

const provincesStats = {};
for (const p of PROVINCE_ORDER_LIST) {
  const pchs = mainland.filter((c) => c.region.province === p);
  if (!pchs.length) continue;
  const meta = byProvince.get(pchs[0].region.slug.split('/')[0]);
  const cities = {};
  for (const c of pchs) if (c.region.city) cities[c.region.city] = (cities[c.region.city] || 0) + 1;
  provincesStats[p] = {
    channels: pchs.length,
    cities,
    file: meta ? `regions/cn/${meta.slug}.m3u` : null,
  };
}
const hmtStats = {
  香港: tvList.filter((c) => c.region.countryCode === 'HK' && c.region.explicit).length,
  澳门: tvList.filter((c) => c.region.countryCode === 'MO' && c.region.explicit).length,
  台湾: tvList.filter((c) => c.region.countryCode === 'TW' && c.region.explicit).length,
  港澳台未细分: tvList.filter((c) => c.region.countryCode === 'HMT' && c.region.explicit).length,
};
const noRegionChannels = tvList.filter((c) => !c.region.explicit);
const noRegionByType = {};
const noRegionByCountry = {};
for (const c of noRegionChannels) {
  noRegionByType[c.type] = (noRegionByType[c.type] || 0) + 1;
  noRegionByCountry[c.region.countryCode] = (noRegionByCountry[c.region.countryCode] || 0) + 1;
}
const overseasStats = {};
for (const c of overseas) overseasStats[c.region.country] = (overseasStats[c.region.country] || 0) + 1;

// 电视频道七类统计（广播单独统计）
const categoryStats = {
  cctv: { label: '央视', channels: (catMap.get('cctv') || []).length },
  satellite: { label: '省级卫视', channels: (catMap.get('satellite') || []).length },
  hkmo: { label: '港澳', channels: (catMap.get('hkmo') || []).length },
  tw: { label: '台湾', channels: (catMap.get('tw') || []).length },
  local: { label: '地方台', channels: (catMap.get('local') || []).length, provinces: {} },
  overseas: { label: '海外', channels: (catMap.get('overseas') || []).length, countries: {} },
  other: { label: '其他', channels: (catMap.get('other') || []).length },
  radio: { label: '广播（单独）', channels: radioChannels.length },
};
for (const c of catMap.get('local') || []) categoryStats.local.provinces[c.region.province] = (categoryStats.local.provinces[c.region.province] || 0) + 1;
for (const c of catMap.get('overseas') || []) categoryStats.overseas.countries[c.region.country] = (categoryStats.overseas.countries[c.region.country] || 0) + 1;

const unmatched = [...new Set(list.filter((c) => c.region.unknown).map((c) => c.displayName))];

// ---------- 可用性统计（按地区 / 来源仓库） ----------
function bucketOf(region) {
  if (region.countryCode === 'HK') return 'hk';
  if (region.countryCode === 'MO') return 'mo';
  if (region.countryCode === 'TW') return 'tw';
  if (region.countryCode === 'HMT') return 'hmt_other';
  if (region.bucket === 'overseas') return 'overseas';
  return 'mainland';
}
const avail = {
  buckets: {
    mainland: { candidates: 0, check_ok: 0, verified: 0, usable: 0 },
    hk: { candidates: 0, check_ok: 0, verified: 0, usable: 0 },
    mo: { candidates: 0, check_ok: 0, verified: 0, usable: 0 },
    tw: { candidates: 0, check_ok: 0, verified: 0, usable: 0 },
    hmt_other: { candidates: 0, check_ok: 0, verified: 0, usable: 0 },
    overseas: { candidates: 0, check_ok: 0, verified: 0, usable: 0 },
    all: { candidates: 0, check_ok: 0, verified: 0, usable: 0 },
  },
  by_region: {},
  by_country: {},
  by_source: {},
};
const availSeen = new Set();
for (const it of items) {
  if (availSeen.has(it.url)) continue;
  availSeen.add(it.url);
  if (BAD_URL_RE.test(it.url)) continue;
  const c = classifyItem(it);
  if (!c.name || isJunk(it, c.name)) continue;
  const bucket = bucketOf(c.region);
  for (const k of [bucket, 'all']) avail.buckets[k].candidates++;
  let regionKey = c.region.label;
  if (!avail.by_region[regionKey]) avail.by_region[regionKey] = { candidates: 0, check_ok: 0, verified: 0, usable: 0 };
  avail.by_region[regionKey].candidates++;
  let countryKey = null;
  if (bucket === 'overseas' || bucket === 'hk' || bucket === 'mo' || bucket === 'tw') {
    countryKey = c.region.countryCode === 'HK' ? '中国香港' : c.region.countryCode === 'MO' ? '中国澳门' : c.region.countryCode === 'TW' ? '中国台湾' : c.region.country;
    if (!avail.by_country[countryKey]) avail.by_country[countryKey] = { candidates: 0, check_ok: 0, verified: 0, usable: 0 };
    avail.by_country[countryKey].candidates++;
  }
  const repo = (it.file || '').split('/')[1] || '?';
  if (!avail.by_source[repo]) avail.by_source[repo] = { candidates: 0, check_ok: 0, verified: 0, usable: 0 };
  avail.by_source[repo].candidates++;

  const cr = check.results[it.url];
  const checkOk = !!(cr && cr.ok);
  if (checkOk) {
    for (const o of [avail.buckets[bucket], avail.buckets.all, avail.by_region[regionKey], avail.by_source[repo]]) o.check_ok++;
    if (countryKey) avail.by_country[countryKey].check_ok++;
  }
  let verified = false;
  if (checkOk) {
    const vr = v2 && v2.results[it.url];
    const mediaKind = /m3u8|video\/|audio\/|application\/octet-stream|binary\/|media/i.test(cr.kind || '');
    if (v2) verified = vr ? !!vr.ok : !mediaKind;
    else verified = true;
  }
  if (verified) {
    for (const o of [avail.buckets[bucket], avail.buckets.all, avail.by_region[regionKey], avail.by_source[repo]]) o.verified++;
    if (countryKey) avail.by_country[countryKey].verified++;
  }
  let usable = verified;
  if (usable && v3 && ['hmt', 'overseas'].includes(c.region.bucket)) usable = v3ok.has(it.url);
  if (usable) {
    for (const o of [avail.buckets[bucket], avail.buckets.all, avail.by_region[regionKey], avail.by_source[repo]]) o.usable++;
    if (countryKey) avail.by_country[countryKey].usable++;
  }
}
for (const group of [avail.buckets, avail.by_region, avail.by_country, avail.by_source]) {
  for (const v of Object.values(group)) v.rate = v.candidates ? +(v.usable / v.candidates).toFixed(4) : 0;
}

const availability = {
  generated_at: new Date().toISOString(),
  check_time: check.time,
  verify_time: v2 ? v2.time : null,
  overseas_strict_time: v3 ? v3.time : null,
  notes: 'verified=首轮 + 严格分片校验通过；usable 对港澳台/海外额外要求连续两次严格校验通过；rate=usable/candidates。',
  buckets: avail.buckets,
  by_country: avail.by_country,
  by_source: avail.by_source,
  by_region: avail.by_region,
};
fs.writeFileSync(path.join(OUT, 'availability.json'), JSON.stringify(availability, null, 1));

const stats = {
  generated_at: new Date().toISOString(),
  check_time: check.time,
  verify_time: v2 ? v2.time : null,
  overseas_strict_time: v3 ? v3.time : null,
  probed: check.probed,
  check_ok: check.ok,
  verified_ok: v2 ? v2.ok : null,
  usable_entries: usableEntries,
  channels: list.length,
  tv_channels: tvList.length,
  radio_channels: radioChannels.length,
  urls_total: list.reduce((a, c) => a + c.urlCount, 0),
  zhejiang_mobile_channels: zjList.length,
  zhejiang_mobile_radio_channels: zjRadio.length,
  by_category: categoryStats,
  by_group: byGroup,
  by_type: typeStats,
  by_region: {
    mainland: {
      national: { cctv: mainland.filter((c) => c.region.national === 'cctv').length, national: mainland.filter((c) => c.region.national === 'national').length },
      provinces: provincesStats,
    },
    hmt: hmtStats,
    overseas: overseasStats,
    overseas_broad_channels: tvList.filter((c) => ['EU', 'AFR'].includes(c.region.countryCode)).length,
    no_region_channels: noRegionChannels.length,
    no_region_by_type: noRegionByType,
    no_region_by_country: noRegionByCountry,
    radio_channels: radioChannels.length,
  },
  availability_summary: avail.buckets,
  unmatched_channels: unmatched,
  channels_detail: list.map((c) => ({
    name: c.displayName,
    region: c.region.label,
    country: c.region.countryCode,
    province: c.region.province || null,
    city: c.region.city || null,
    category: categoryOf(c),
    type: c.type,
    type_label: c.typeLabel || TYPE_LABELS[c.type],
    group: c.legacyGroup,
    satellite: c.satellite,
    region_explicit: !!c.region.explicit,
    no_region: !!c.region.noRegion,
    radio: c.type === 'radio',
    host: c.best ? c.best.host : '',
    zj_mobile: c.isZjMobile,
    url: c.urls[0],
  })),
};
fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify(stats, null, 1));

const index = {
  generated_at: stats.generated_at,
  channels: stats.channels,
  playlists: [
    { name: '电视频道（七类）', file: 'all.m3u' },
    { name: '电视频道（按类型分组）', file: 'all-by-type.m3u' },
    { name: '央视', file: 'categories/cctv.m3u', channels: categoryStats.cctv.channels },
    { name: '省级卫视', file: 'categories/satellite.m3u', channels: categoryStats.satellite.channels },
    { name: '港澳', file: 'categories/hkmo.m3u', channels: categoryStats.hkmo.channels },
    { name: '台湾', file: 'categories/tw.m3u', channels: categoryStats.tw.channels },
    { name: '地方台（按省）', file: 'categories/local.m3u', channels: categoryStats.local.channels },
    { name: '海外（按国家）', file: 'categories/overseas.m3u', channels: categoryStats.overseas.channels },
    { name: '其他', file: 'categories/other.m3u', channels: categoryStats.other.channels },
    { name: '广播（单独，不计入七类）', file: 'radio.m3u', channels: categoryStats.radio.channels },
    { name: '浙江移动 CDN 优先（电视）', file: 'priority/zhejiang-mobile.m3u' },
    { name: '浙江移动 CDN 优先（广播）', file: 'priority/zhejiang-mobile-radio.m3u' },
    ...Object.entries(typeStats).map(([k, v]) => ({ name: `类型 · ${v.label}`, file: v.file, channels: v.channels })),
    ...Object.entries(provincesStats).map(([k, v]) => ({ name: `中国 · ${k}`, file: v.file, channels: v.channels })),
    { name: '中国香港', file: 'regions/hk.m3u', channels: hmtStats['香港'] },
    { name: '中国澳门', file: 'regions/mo.m3u', channels: hmtStats['澳门'] },
    { name: '中国台湾', file: 'regions/tw.m3u', channels: hmtStats['台湾'] },
    { name: '海外全部（有明确国家）', file: 'regions/overseas.m3u', channels: overseas.length },
    ...LEGACY.filter((g) => g !== 'radio').map((g) => ({ name: `兼容 · ${LEGACY_TITLE[g]}`, file: `${g}.m3u`, channels: byGroup[g] })),
  ].filter((x) => x.file && fs.existsSync(path.join(OUT, x.file))),
};
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 1));

// 根 README 同步统计
const readme = path.join(ROOT, 'README.md');
if (fs.existsSync(readme)) {
  const md = fs.readFileSync(readme, 'utf8');
  const start = '<!-- STATS:START -->';
  const end = '<!-- STATS:END -->';
  if (md.includes(start) && md.includes(end)) {
    const pct = (v) => (v.rate * 100).toFixed(1) + '%';
    const rows = Object.entries(avail.buckets).filter(([k]) => ['hk', 'mo', 'tw', 'overseas'].includes(k));
    const block = [
      start,
      `生成时间：${stats.generated_at}；当前共 **${tvList.length}** 个电视频道、**${radioChannels.length}** 个广播频道，**${usableEntries}** 条可用线路；其中 **${zjList.length}** 个电视频道、**${zjRadio.length}** 个广播频道已优先使用浙江移动 CDN。`,
      '',
      '电视七类（`all.m3u` 的 `group-title`；广播单独放在 `radio.m3u`，不计入七类）：',
      '',
      '| 分类 | 频道数 |',
      '| --- | ---: |',
      `| 央视 | ${categoryStats.cctv.channels} |`,
      `| 省级卫视 | ${categoryStats.satellite.channels} |`,
      `| 港澳 | ${categoryStats.hkmo.channels} |`,
      `| 台湾 | ${categoryStats.tw.channels} |`,
      `| 地方台（按省） | ${categoryStats.local.channels} |`,
      `| 海外（按国家） | ${categoryStats.overseas.channels} |`,
      `| 其他 | ${categoryStats.other.channels} |`,
      `| 广播（单独，不计入七类） | ${categoryStats.radio.channels} |`,
      '',
      '港澳台与海外源的实际可用性（严格校验：必须拿到真实媒体分片，港澳台/海外连续两次通过）：',
      '',
      '| 区域 | 候选 URL | 首轮通过 | 分片校验通过 | 最终可用 | 可用率 |',
      '| --- | ---: | ---: | ---: | ---: | ---: |',
      ...rows.map(([k, v]) => {
        const label = { hk: '香港', mo: '澳门', tw: '台湾', overseas: '海外' }[k] || k;
        return `| ${label} | ${v.candidates} | ${v.check_ok} | ${v.verified} | ${v.usable} | ${pct(v)} |`;
      }),
      '',
      `详细分区、类型与来源统计见 [dist/availability.json](dist/availability.json) 与 [dist/stats.json](dist/stats.json)。`,
      end,
    ].join('\n');
    fs.writeFileSync(readme, md.slice(0, md.indexOf(start)) + block + md.slice(md.indexOf(end) + end.length));
  }
}

console.log('usable entries', usableEntries, 'channels', list.length, 'zj-mobile', zjList.length,
  'by group', JSON.stringify(byGroup), 'by type', JSON.stringify(Object.fromEntries(Object.entries(typeStats).map(([k, v]) => [k, v.channels]))));
