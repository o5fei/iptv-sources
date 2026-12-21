# iptv-sources

多源聚合的中文 IPTV 直播源。脚本抓取公开仓库的 M3U 列表，逐条探测可用性，按频道归一化去重，每个频道保留一条最稳的线路，生成可直接导入 TiviMate / Kodi / PotPlayer 的播放列表。

## 直接使用

全部列表：`https://raw.githubusercontent.com/o5fei/iptv-sources/main/dist/all.m3u`

TiviMate 里选“添加节目列表”，填上面的地址即可；更新时重新加载列表就会拿到最新内容。

## 当前规模

生成时间：2026-12-21T04:55:04.773Z，候选通过 1963 条，最终 1468 个频道各保留 1 条线路。

| 分组 | 文件 | 频道数 |
| --- | --- | --- |
| 央视 | `dist/cctv.m3u` | 24 |
| 卫视 | `dist/satellite.m3u` | 39 |
| 地方台 | `dist/local.m3u` | 214 |
| 港澳台 | `dist/hktw.m3u` | 37 |
| 影视剧场 | `dist/movie.m3u` | 78 |
| 体育 | `dist/sports.m3u` | 13 |
| 音乐 | `dist/music.m3u` | 69 |
| 少儿 | `dist/kids.m3u` | 17 |
| 新闻财经 | `dist/news.m3u` | 145 |
| 戏曲曲艺 | `dist/opera.m3u` | 3 |
| 广播 | `dist/radio.m3u` | 233 |
| 其他 | `dist/other.m3u` | 596 |

## 说明

- 每个频道只保留 1 条最稳的线路：综合探测通过、响应速度、浙江移动 CDN 优先来打分。
- 只保留 HTTP(S) 单播源；`rtp/rtsp/udp` 组播源依赖运营商内网，离开当地宽带就失效，直接剔除。
- 纯音频流（`/audio/`）从电视频道中剔除，广播频率单独放在 `radio.m3u`。
- 两级探测：先取列表头判断是否返回 m3u8/视频流，再对 m3u8 取子列表并下载首个 TS 分片头部确认能播。
- 源站随时可能失效或更换鉴权参数，以实际播放为准；本项目只做聚合与筛选，不托管任何视频流。

## 目录

```
scripts/sources.json   抓取哪些仓库及其文件过滤规则
scripts/harvest.mjs    抓取 m3u 到 raw/（不入库）
scripts/parse.mjs      解析为 items-zh.json
scripts/check.mjs      并发探测 URL 可用性，输出 check.json
scripts/retry.mjs      对首轮失败项做二轮宽松重试
scripts/merge.mjs      合并两轮探测结果
scripts/verify2.mjs    二级验证 m3u8 子列表与分片
scripts/build.mjs      频道归一化 + 去重 + 分组，生成 dist/
dist/stats.json        最近一次生成的统计
.github/workflows/update.yml  仅手动触发（workflow_dispatch）
```

本地运行：

```bash
node scripts/harvest.mjs
node scripts/parse.mjs
node scripts/check.mjs --concurrency=600 --hostlimit=10 --timeout=6000 --out=check.json
node scripts/retry.mjs --check=check.json --out=check-retry.json
node scripts/merge.mjs
node scripts/verify2.mjs --check=check-merged.json --out=verify2.json
node scripts/build.mjs --check=check-merged.json --v2=verify2.json
```
