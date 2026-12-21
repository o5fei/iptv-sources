# iptv-sources

多源聚合的中文 IPTV 直播源。脚本每天自动抓取公开仓库的 M3U 列表，逐条探测可用性，按频道去重后生成可直接导入 TiviMate / Kodi / PotPlayer 的播放列表。

## 直接使用

| 列表 | 内容 | 地址 |
| --- | --- | --- |
| 全部 | 央视 + 卫视 + 地方台 + 港澳台 | `https://raw.githubusercontent.com/o5fei/iptv-sources/main/dist/all.m3u` |
| 央视 | CCTV 各频道 | `https://raw.githubusercontent.com/o5fei/iptv-sources/main/dist/cctv.m3u` |
| 卫视 | 省级卫视 | `https://raw.githubusercontent.com/o5fei/iptv-sources/main/dist/satellite.m3u` |
| 地方台 | 省市县地方频道 | `https://raw.githubusercontent.com/o5fei/iptv-sources/main/dist/local.m3u` |
| 港澳台 | 港澳台频道 | `https://raw.githubusercontent.com/o5fei/iptv-sources/main/dist/hktw.m3u` |

TiviMate 里选“添加节目列表”，填上面的地址即可，每天自动更新。

## 说明

- 每个频道最多保留 5 条可用线路，按探测顺序排列，第一条不通会自动尝试后面的。
- 只保留 HTTP(S) 单播源；`rtp/rtsp/udp` 组播源依赖运营商内网，离开当地宽带就失效，直接剔除。
- 探测只在生成列表时做一次；源站随时可能失效或更换鉴权参数，以实际播放为准。
- 源站全部来自公开仓库，本项目只做聚合与可用性筛选，不托管任何视频流。

## 目录

```
scripts/sources.json   抓取哪些仓库及其文件过滤规则
scripts/harvest.mjs    抓取 m3u 到 raw/（仅本地，不入库）
scripts/parse.mjs      解析为 items-zh.json
scripts/check.mjs      并发探测 URL 可用性，输出 check.json
scripts/build.mjs      按频道归一化 + 去重，生成 dist/
dist/stats.json        最近一次生成的统计
.github/workflows/update.yml  每天 UTC 18:00（北京时间 02:00）自动更新
```

本地运行：

```bash
node scripts/harvest.mjs
node scripts/parse.mjs
node scripts/check.mjs --concurrency=600 --hostlimit=10 --timeout=6000 --out=check.json
node scripts/build.mjs --check=check.json
```
