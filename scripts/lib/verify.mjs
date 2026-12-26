// 严格播放校验：HLS 取到真实媒体分片，并校验 TS / fMP4 / 音视频字节
import { buildHeaders } from './net.mjs';

async function readLimited(r, max) {
  if (!r.body) return Buffer.alloc(0);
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
  return Buffer.concat(chunks).subarray(0, max);
}

async function getText(url, item, timeout, max = 131072) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(url, { redirect: 'follow', signal: ctrl.signal, headers: buildHeaders(item) });
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    if (!r.ok) return { status: r.status, text: '', ct };
    return { status: r.status, text: (await readLimited(r, max)).toString('utf8'), ct, url: r.url || url };
  } catch (e) {
    return { status: 0, text: '', ct: '', err: e.name || 'error' };
  } finally { clearTimeout(timer); }
}

function looksText(ct, body) {
  if (/^(text\/|application\/(json|xml|xhtml))/.test(ct)) return true;
  const head = body.toString('utf8', 0, 80).trimStart();
  return /^<(!doctype|html|\?xml)|^\{|^\[/.test(head);
}

function mediaFormat(ct, body, encrypted) {
  if (body.length === 0 || looksText(ct, body)) return '';
  if (body.length >= 188 && body[0] === 0x47 && (body.length < 189 || body[188] === 0x47)) return 'ts';
  const head = body.subarray(0, 96).toString('latin1');
  if (/ftyp|styp|moof|moov|sidx|mdat/.test(head)) return 'fmp4';
  if (/^(video\/|audio\/)/.test(ct)) return 'media';
  if (/^(application\/octet-stream|binary\/|application\/vnd\.apple\.mpegurl)/.test(ct)) return 'binary';
  if (encrypted && body.length > 0) return 'encrypted';
  return '';
}

async function probeSegment(url, item, timeout, encrypted = false) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(url, {
      redirect: 'follow', signal: ctrl.signal,
      headers: buildHeaders(item, { Range: 'bytes=0-8191' }),
    });
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    const body = await readLimited(r, 8192);
    const okStatus = r.status === 200 || r.status === 206;
    const format = okStatus ? mediaFormat(ct, body, encrypted) : '';
    return { ok: !!format, status: r.status, ct, bytes: body.length, format, url: r.url || url };
  } catch (e) {
    return { ok: false, status: 0, ct: '', bytes: 0, format: 'err:' + (e.name || 'error') };
  } finally { clearTimeout(timer); }
}

function abs(base, rel) {
  try { return new URL(rel, base).href; } catch { return rel; }
}

// epg.pw 等聚合站经常返回“无信号”占位片；TS 字节合法但不是真频道
const PLACEHOLDER_RE = /nosignal|no[_-]?signal|placeholder|blackframe|testpattern|error[_-]?h264|static[_-]?noise/i;
function isPlaceholder(url) { return PLACEHOLDER_RE.test(String(url || '')); }

function segmentLines(text) {
  return text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
}

async function verifyHlsInner(url, item, { timeout, depth = 0 }) {
  const first = await getText(url, item, timeout);
  if (first.status !== 200 || !/^\uFEFF?\s*#EXTM3U/i.test(first.text)) {
    return { ok: false, stage: 'index', status: first.status, ct: first.ct };
  }
  const text = first.text;
  // 主列表：尝试前 3 个子列表，避免第一条变体失效导致误判
  if (/#EXT-X-STREAM-INF/i.test(text)) {
    if (depth >= 3) return { ok: false, stage: 'master-depth' };
    const lines = text.split(/\r?\n/);
    const variants = [];
    for (let i = 0; i < lines.length; i++) {
      if (/^#EXT-X-STREAM-INF/i.test(lines[i].trim())) {
        for (let j = i + 1; j < lines.length; j++) {
          const l = lines[j].trim();
          if (!l) continue;
          if (l.startsWith('#')) continue;
          variants.push(abs(url, l));
          break;
        }
      }
    }
    if (!variants.length) return { ok: false, stage: 'master-empty' };
    const realVariants = variants.filter((v) => !isPlaceholder(v));
    if (!realVariants.length) return { ok: false, stage: 'placeholder' };
    let last = null;
    for (const v of realVariants.slice(0, 3)) {
      const r = await verifyHlsInner(v, item, { timeout, depth: depth + 1 });
      if (r.ok) return { ...r, stage: 'master', variant: v };
      last = r;
    }
    return { ok: false, stage: 'master', ...last };
  }
  const segs = segmentLines(text);
  if (!segs.length) return { ok: false, stage: 'seg-missing' };
  const encrypted = /#EXT-X-KEY:METHOD=(?!NONE)/i.test(text);
  const seg = abs(url, segs[0]);
  if (isPlaceholder(seg)) return { ok: false, stage: 'placeholder', seg };
  // 少数源把子列表当分片
  if (/\.m3u8(\?|$)/i.test(seg) && depth < 3) {
    return verifyHlsInner(seg, item, { timeout, depth: depth + 1 });
  }
  const h = await probeSegment(seg, item, timeout, encrypted);
  return { ok: h.ok, stage: 'seg', segStatus: h.status, ct: h.ct, bytes: h.bytes, format: h.format, seg };
}

async function verifyDirectInner(url, item, { timeout }) {
  if (isPlaceholder(url)) return { ok: false, stage: 'placeholder' };
  const h = await probeSegment(url, item, timeout, false);
  return { ok: h.ok, stage: 'direct', status: h.status, ct: h.ct, bytes: h.bytes, format: h.format };
}

/**
 * 校验一个流地址。
 * @param {string} url
 * @param {object} item 条目（含 ua / referer / origin）
 * @param {{kind?: string, timeout?: number, attempts?: number}} opts
 */
export async function verifyStream(url, item, opts = {}) {
  const timeout = opts.timeout || 8000;
  const attempts = Math.max(1, opts.attempts || 1);
  const isHls = opts.kind === 'm3u8' || /\.m3u8(\?|$)/i.test(url) || opts.kind === 'application/vnd.apple.mpegurl';
  let last = { ok: false, stage: 'none' };
  for (let i = 0; i < attempts; i++) {
    const t0 = Date.now();
    try {
      const r = isHls
        ? await verifyHlsInner(url, item, { timeout })
        : await verifyDirectInner(url, item, { timeout });
      last = { ...r, ms: Date.now() - t0, attempts: i + 1 };
      if (r.ok) return last;
    } catch (e) {
      last = { ok: false, stage: 'err', err: e.name || 'error', ms: Date.now() - t0, attempts: i + 1 };
    }
    if (i + 1 < attempts) await new Promise((r) => setTimeout(r, 250));
  }
  return last;
}

export function withDeadline(promise, ms, label = 'timeout') {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve({ ok: false, stage: label }), ms)),
  ]);
}
