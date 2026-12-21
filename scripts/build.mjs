#!/usr/bin/env node
// 用公开源生成 dist 播放列表
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const CHECK = path.join(ROOT, args.check || 'check.json');
const MAX_PER_CHANNEL = parseInt(args.max || '1', 10);

const items = JSON.parse(fs.readFileSync(path.join(ROOT, 'items-zh.json'), 'utf8'));
const check = JSON.parse(fs.readFileSync(CHECK, 'utf8'));
try { const rt = JSON.parse(fs.readFileSync(path.join(ROOT, args.retry || 'check-retry.json'), 'utf8')); for (const [u, r] of Object.entries(rt.results)) { if (r.ok && !(check.results[u] && check.results[u].ok)) check.results[u] = r; } } catch {}
const okUrls = new Set(Object.entries(check.results).filter(([, r]) => r.ok).map(([u]) => u));
let v2ok = null;
try {
  const v2 = JSON.parse(fs.readFileSync(path.join(ROOT, args.v2 || 'verify2.json'), 'utf8'));
  v2ok = new Set(Object.entries(v2.results).filter(([, r]) => r.ok).map(([u]) => u));
} catch {}
const dropHosts = new Set(check.hostsDead || []);

// ---------- 频道名归一化 ----------
const CCT_ALIAS = [
  [/央视综合|中央电视台综合/, 'CCTV1'], [/央视财经|中央电视台财经/, 'CCTV2'],
  [/央视综艺|中央电视台综艺/, 'CCTV3'], [/央视中文国际|央视国际|中央电视台中文国际/, 'CCTV4'],
  [/央视体育赛事|央视赛事|央视体育\+|CCTV5\+|CCTV5体育赛事/, 'CCTV5+'],
  [/央视体育|中央电视台体育/, 'CCTV5'], [/央视电影|中央电视台电影/, 'CCTV6'],
  [/央视国防军事|央视军事|中央电视台军事/, 'CCTV7'], [/央视电视剧|中央电视台电视剧/, 'CCTV8'],
  [/央视纪录|央视记录|中央电视台纪录/, 'CCTV9'], [/央视科教|中央电视台科教/, 'CCTV10'],
  [/央视戏曲|中央电视台戏曲/, 'CCTV11'], [/央视社会与法|央视社会|中央电视台社会与法/, 'CCTV12'],
  [/央视新闻|中央电视台新闻/, 'CCTV13'], [/央视少儿|中央电视台少儿/, 'CCTV14'],
  [/央视音乐|中央电视台音乐/, 'CCTV15'], [/央视奥林匹克|央视奥运|中央电视台奥林匹克/, 'CCTV16'],
  [/央视农业农村|央视农业|中央电视台农业农村/, 'CCTV17'],
];
const NOISE = /(超高清|超清|高清|标清|蓝光|原画|测试|备用|线路\d+|直播|HD|FHD|UHD|4K|8K|1080P|720P|576P|\d{3,4}[xX*]\d{3,4}|\(.*?\)|（.*?）|\[.*?\]|【.*?】)/g;
const CJK_NUM = '[\\u4e00-\\u9fff]';

function coreName(raw) {
  let s = (raw || '').trim().replace(/(\d)\s*-(?=\s*[\d\u4e00-\u9fff])/g, '$1');
  for (const [re, to] of CCT_ALIAS) { if (re.test(s)) { s = to; break; } }
  const m = s.match(/CCTV[\s-]?(\d{1,2})(\+)?(?![\d.])/i);
  if (m) return `CCTV${Number(m[1])}${m[2] ? '+' : ''}`;
  s = s.replace(NOISE, '').replace(/[\s\-_.·:：]/g, '').trim();
  return s;
}

const HK_RE = /香港|台湾|臺灣|澳门|澳門|凤凰|鳳凰|翡翠|明珠|TVB|澳视|澳視|中天|民视|民視|台视|台視|华视|華視|中视|中視|东森|東森|三立|非凡|年代|八大|龙华|龍華|公视|公視|客家|原民|TVBS|寰宇|莲花|蓮花|澳亚|澳亞|无线|無綫|ViuTV|HOY|濠江/;
const LOCAL_RE = /浙江|杭州|宁波|寧波|温州|嘉兴|湖州|绍兴|紹興|金华|衢州|舟山|台州|丽水|西湖|钱江|钱塘|民生|都市|教科|公共|新闻综合|华数|地方|县级|区县|市县/;

function classify(name) {
  if (/^CCTV\d|^CGTN/.test(name)) return 'cctv';
  if (/卫视$/.test(name)) return 'satellite';
  if (HK_RE.test(name)) return 'hktw';
  if (LOCAL_RE.test(name)) return 'local';
  for (const [re, g] of MISC_RULES) if (re.test(name)) return g;
  return 'other';
}
const GROUP_TITLE = { cctv: '央视', satellite: '卫视', local: '地方台', hktw: '港澳台', '影视剧场': '影视剧场', '体育': '体育', '音乐': '音乐', '少儿': '少儿', '新闻财经': '新闻财经', '戏曲曲艺': '戏曲曲艺', '广播': '广播', other: '其他' };
const SLUG = { cctv: 'cctv', satellite: 'satellite', local: 'local', hktw: 'hktw', '影视剧场': 'movie', '体育': 'sports', '音乐': 'music', '少儿': 'kids', '新闻财经': 'news', '戏曲曲艺': 'opera', '广播': 'radio', other: 'other' };


const MISC_RULES = [
  [/影视|电影|剧场|剧集|电视剧|纪录片|动漫|综艺|短剧|影院|院线/, '影视剧场'],
  [/体育|足球|篮球|NBA|英超|赛事|赛车|奥运/, '体育'],
  [/音乐|金曲|演唱会|MV|舞曲|DJ|音悦/, '音乐'],
  [/少儿|卡通|动漫|动画|儿童|幼教|玩具|动漫/, '少儿'],
  [/新闻|资讯|财经|证券|经济/, '新闻财经'],
  [/戏曲|越剧|京剧|豫剧|黄梅戏|相声/, '戏曲曲艺'],
  [/广播|FM|之声|电台/, '广播'],
];

// ---------- 聚合 ----------
const channels = new Map();
let usable = 0;
for (const it of items) {
  if (!okUrls.has(it.url)) continue;
  if (v2ok && check.results[it.url].kind === 'm3u8' && !v2ok.has(it.url)) continue;
  const name = coreName(it.name);
  if (!name) continue;
  if (/\/audio\/|_audio\/|audio\.m3u8/i.test(it.url)) continue;
  usable++;
  if (!channels.has(name)) channels.set(name, { name, group: classify(name), logos: new Set(), ids: new Set(), urls: [] });
  const ch = channels.get(name);
  if (it.logo && !/your_logo|example|\{\{/.test(it.logo)) ch.logos.add(it.logo);
  if (it.id) ch.ids.add(it.id);
  if (!ch.urls.includes(it.url)) ch.urls.push(it.url);
}

const order = { cctv: 0, satellite: 1, local: 2, hktw: 3, '影视剧场': 4, '体育': 5, '音乐': 6, '少儿': 7, '新闻财经': 8, '戏曲曲艺': 9, '广播': 10, other: 11 };
const cctvNo = (n) => { const m = n.match(/^CCTV(\d+)/); return m ? Number(m[1]) : 99; };
const list = [...channels.values()].sort((a, b) => (order[a.group] - order[b.group]) || (a.group === 'cctv' ? cctvNo(a.name) - cctvNo(b.name) : a.name.localeCompare(b.name, 'zh')));
const score = (u) => {
  let s = 0;
  if (/hwltc\.tv\.cdn\.zj\.chinamobile\.com/.test(u)) s += 1000;
  else if (/chinamobile\.com/.test(u)) s += 300;
  if (/^https:/.test(u)) s += 20;
  if (/\.m3u8/i.test(u)) s += 10;
  const ms = (check.results[u] && check.results[u].ms) || 0;
  s -= Math.min(20, ms / 400);
  return s;
};
for (const ch of list) ch.urls = [...new Set(ch.urls)].sort((a, b) => score(b) - score(a)).slice(0, MAX_PER_CHANNEL);

function render(chs) {
  const lines = ['#EXTM3U'];
  for (const ch of chs) {
    const logo = ch.logos.size ? ` tvg-logo="${[...ch.logos][0]}"` : '';
    const id = ch.ids.size ? ` tvg-id="${[...ch.ids][0]}"` : '';
    for (let i = 0; i < ch.urls.length; i++) {
      const suffix = ch.urls.length > 1 ? ` (${i + 1})` : '';
      lines.push(`#EXTINF:-1 tvg-name="${ch.name}"${id}${logo} group-title="${GROUP_TITLE[ch.group]}",${ch.name}${suffix}`);
      lines.push(ch.urls[i]);
    }
  }
  return lines.join('\n') + '\n';
}

const OUT = path.join(ROOT, 'dist');
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'all.m3u'), render(list));
for (const g of Object.keys(GROUP_TITLE)) fs.writeFileSync(path.join(OUT, `${SLUG[g]}.m3u`), render(list.filter((c) => c.group === g)));

const stats = {
  generated_at: new Date().toISOString(),
  check_time: check.time,
  probed: check.probed,
  usable_entries: usable,
  channels: list.length,
  by_group: Object.fromEntries(Object.keys(GROUP_TITLE).map((g) => [g, list.filter((c) => c.group === g).length])),
  by_group_sources: Object.fromEntries(Object.keys(GROUP_TITLE).map((g) => [g, list.filter((c) => c.group === g).reduce((a, c) => a + c.urls.length, 0)])),
  channels_detail: list.map((c) => ({ name: c.name, group: c.group, sources: c.urls.length })),
};
fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify(stats, null, 1));
console.log('usable entries', usable, 'channels', list.length, 'by group', JSON.stringify(stats.by_group), 'sources', JSON.stringify(stats.by_group_sources));
