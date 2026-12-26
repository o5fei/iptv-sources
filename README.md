# iptv-sources

多源聚合的中文 IPTV 直播源。脚本抓取公开仓库的 M3U 列表，逐条探测可用性，按频道归一化去重，并把电视频道分为 **央视、省级卫视、港澳、台湾、地方台（按省）、海外（按国家）、其他** 七类；广播单独成表，不混入七类。另提供按类型筛选的辅助列表；每个频道保留一条最稳线路，**浙江移动 CDN 优先**。

## 直接使用

- 电视频道（七类）：`https://raw.githubusercontent.com/o5fei/iptv-sources/main/dist/all.m3u`
- 电视频道（按类型）：`https://raw.githubusercontent.com/o5fei/iptv-sources/main/dist/all-by-type.m3u`
- 广播（单独）：`https://raw.githubusercontent.com/o5fei/iptv-sources/main/dist/radio.m3u`
- 七类目录：`dist/categories/cctv.m3u`、`dist/categories/satellite.m3u`、`dist/categories/hkmo.m3u`、`dist/categories/tw.m3u`、`dist/categories/local.m3u`、`dist/categories/overseas.m3u`、`dist/categories/other.m3u`
- 地方台按省：`dist/categories/local/<省份拼音>.m3u`
- 海外按国家：`dist/categories/overseas/<国家代码>.m3u`
- 浙江移动 CDN 优先（电视）：`dist/priority/zhejiang-mobile.m3u`
- 浙江移动 CDN 优先（广播）：`dist/priority/zhejiang-mobile-radio.m3u`（没有可用线路时为空列表）
- 地区/类型明细：`dist/regions/`、`dist/types/`
- 旧版分组文件仍保留在 `dist/` 根目录：`cctv.m3u`、`satellite.m3u`、`local.m3u`、`hktw.m3u`、`movie.m3u`、`sports.m3u`、`music.m3u`、`kids.m3u`、`news.m3u`、`opera.m3u`、`radio.m3u`、`other.m3u`

TiviMate / Kodi / PotPlayer 里直接填上面的 m3u 地址即可；更新时重新加载列表。

## 分类规则

**电视频道七类**

- **央视**：CCTV / CGTN 系列。
- **省级卫视**：中国大陆省级卫视（北京卫视、东方卫视、浙江卫视、兵团卫视等）。
- **港澳**：香港、澳门电视频道。
- **台湾**：台湾电视频道。
- **地方台·省**：按省分组，例如 `地方台·浙江`、`地方台·北京`；城市/区县明细在 `regions/cn/` 和 `categories/local/`。
- **海外·国家**：按国家分组；只有能判断到具体国家的频道才进入，欧洲/非洲/国际等跨国频道归“其他”。
- **其他**：国家级非央视频道、无明确地区内容（点播/网络/数字付费）、港澳台未细分、跨国或无国家海外频道、无法归属的频道。

**广播**

广播单独放在 `radio.m3u`（统一 `group-title="广播"`）、`types/radio.m3u`（按地区分组）、`priority/zhejiang-mobile-radio.m3u`；不放入 `all.m3u` / `all-by-type.m3u`，也不计入七类。

**辅助类型维度**

`all-by-type.m3u` 和 `types/*.m3u` 提供按类型的辅助筛选（`综合`、`新闻`、`财经`、`体育`、`影视剧场`、`综艺娱乐`、`纪录`、`科教`、`少儿`、`音乐`、`戏曲曲艺`、`法治`、`军事`、`农业`、`生活`、`交通`、`购物`、`其他`；广播在 `types/radio.m3u` 单独存在）。`regions/*.m3u` 提供省/市/国家明细。`all.m3u` 的 `group-title` 为七类（地方台/海外细分为 `地方台·省`、`海外·国家`）。每个频道同时带 `tvg-country`，方便播放器识别。

## 浙江移动 CDN 优先

每个频道从所有通过校验的线路里按以下顺序打分：

1. 域名属于 `*.zj.chinamobile.com`（浙江移动 CDN，`hwltc.tv.cdn.zj.chinamobile.com` 等）——最高优先级；
2. 其他 `*.chinamobile.com` 域名；
3. 其他运营商 / 公共 CDN；
4. 同优先级下再看 HTTPS、延迟。

只要某频道存在通过校验的浙江移动 CDN 线路，最终保留的就是该线路；`dist/priority/zhejiang-mobile.m3u` 汇总电视频道，`dist/priority/zhejiang-mobile-radio.m3u` 单独汇总广播频道。

## 可用性校验

1. **首轮探测**：按主机分组并发请求，识别 M3U8 / 视频流 / 直播 FLV 等，主机连续失败熔断。
2. **二轮宽松重试**：首轮超时或失败的地址用更长超时再试一次。
3. **严格分片校验**：M3U8 必须逐级取到媒体列表，并真正下载到首个分片；分片需为 TS（`0x47` 同步字节）、fMP4（`ftyp`/`moof` 等）或真实音视频字节，HTML 错误页、空列表、空分片、`nosignal` 占位片和 demo 资产都会被淘汰。直链则校验首段真实字节。
4. **港澳台 / 海外专项复检**：对这些地区的候选线路**连续两次**严格校验都通过才保留，结果写入 `dist/availability.json`。因此海外和港澳台列表里只会有实测能拿到媒体数据的线路，数量会比“看上去能播”的聚合列表少，但更可靠。

源站随时可能失效或更换鉴权参数，以实际播放为准；本项目只做聚合与筛选，不托管任何视频流。

## 广播与“其他”

- 广播频道不参与七类：单独使用 `radio.m3u`，按地区查看用 `types/radio.m3u`；`all.m3u` 和 `all-by-type.m3u` 均不包含广播。
- “其他”收纳不满足六类条件的电视频道：国家级非央视频道、无明确地区内容（点播、网络、数字付费）、港澳台未细分、跨国/无国家海外频道等。无明确地区的频道仍可在 `types/*.m3u` 中按类型筛选。

## 当前规模

<!-- STATS:START -->
生成时间：2026-12-26T02:59:06.755Z；当前共 **2153** 个电视频道、**230** 个广播频道，**2863** 条可用线路；其中 **153** 个电视频道、**0** 个广播频道已优先使用浙江移动 CDN。

电视七类（`all.m3u` 的 `group-title`；广播单独放在 `radio.m3u`，不计入七类）：

| 分类 | 频道数 |
| --- | ---: |
| 央视 | 31 |
| 省级卫视 | 35 |
| 港澳 | 6 |
| 台湾 | 11 |
| 地方台（按省） | 356 |
| 海外（按国家） | 1468 |
| 其他 | 246 |
| 广播（单独，不计入七类） | 230 |

港澳台与海外源的实际可用性（严格校验：必须拿到真实媒体分片，港澳台/海外连续两次通过）：

| 区域 | 候选 URL | 首轮通过 | 分片校验通过 | 最终可用 | 可用率 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 香港 | 390 | 15 | 9 | 9 | 2.3% |
| 澳门 | 66 | 0 | 0 | 0 | 0.0% |
| 台湾 | 592 | 81 | 45 | 44 | 7.4% |
| 海外 | 13006 | 1980 | 1846 | 1790 | 13.8% |

详细分区、类型与来源统计见 [dist/availability.json](dist/availability.json) 与 [dist/stats.json](dist/stats.json)。
<!-- STATS:END -->

## 目录

```
scripts/sources.json       抓取哪些仓库及其文件过滤规则
scripts/catalog.mjs        频道分类规则（国家/省/市/类型、台标别名）
scripts/cn-regions.json    全国省市区县简称与拼音映射
scripts/lib/net.mjs        探测请求头/UA 公共工具
scripts/lib/verify.mjs     严格 HLS / 直链校验
scripts/harvest.mjs        抓取 m3u 到 raw/（不入库）
scripts/parse.mjs          解析为 items.json（去重、保留 UA/Referer）
scripts/check.mjs          首轮并发探测，输出 check.json
scripts/retry.mjs          二轮重试（失败项 + 主机熔断漏掉项，按主机轮询）
scripts/merge.mjs          合并两轮探测结果
scripts/verify2.mjs        严格分片校验
scripts/verify_overseas.mjs 港澳台 / 海外连续两次严格复检
scripts/build.mjs          分类、选线、生成 dist/ 和统计
.github/workflows/update.yml  仅手动触发（workflow_dispatch）
```

本地运行：

```bash
node scripts/harvest.mjs
node scripts/parse.mjs
node scripts/check.mjs --concurrency=300 --hostlimit=8 --timeout=8000 --out=check.json
node scripts/retry.mjs --check=check.json --out=check-retry.json --unprobed=1 --concurrency=150 --hostlimit=8 --timeout=12000
node scripts/merge.mjs
node scripts/verify2.mjs --check=check-merged.json --out=verify2.json
node scripts/verify_overseas.mjs --check=check-merged.json --v2=verify2.json --out=verify-overseas.json
node scripts/build.mjs --check=check-merged.json --v2=verify2.json --overseas=verify-overseas.json
```

统计文件：`dist/stats.json`（频道/分区/类型）、`dist/availability.json`（按区域与来源的实测可用率）、`dist/index.json`（主要入口索引）。
