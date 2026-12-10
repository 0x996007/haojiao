# BFF 初版

使用Node 24 + TypeScript（tsx），只读HTTP服务。默认是合成样例数据，不连接上游、不使用登录凭据。

```sh
npm run bff
# http://127.0.0.1:3001/health
```

接口：

| 方法与路径 | 内容 |
| --- | --- |
| GET /health | mode及upstreamConnected（当前恒为false） |
| GET /v1/schedule | 规范化样例赛程，支持date/region/level/status/page/pageSize |
| GET /v1/matches/:id | 规范化样例比赛详情，含地图/回合/选手数据/前瞻 |
| GET /v1/recorded/team | 原有team.json录制样例 |
| GET /v1/recorded/player | 原有player.json录制样例 |
| GET /v1/recorded/tournament | 原有tournament.json录制样例 |
| GET /v1/recorded/match | 原有match.json录制样例 |

赛程参数是本项目BFF契约，不是对上游参数的猜测：date为北京时间日期YYYY-MM-DD；region=all/CN/Pacific/Americas/EMEA；level=all/S/A/B/C；status=all/scheduled/live/completed/postponed/cancelled；page>=1、pageSize=1..50（默认10）。先过滤全结果、按UTC开始时间排序、再分页。无效/未知参数400，不存在404，写请求405。

BFF与客户端共享 `src/data/contracts.ts` 的Zod契约及样例provider。`recorded`接口只验证外层code/data并返回原始录制payload，不代表完整领域映射已完成；source.mode=recorded。正常样例接口source.mode=sample，前端持续展示来源。

`BFF_DATA_MODE=live npm run bff` 仅用于验证错误处理：当前在线上游请求adapter尚未实现，业务接口返回503 UPSTREAM_NOT_CONFIGURED，绝不退回样例。健康接口仍可用且upstreamConnected=false。

## Expo Go联调

日常离线样例模式不需要启动BFF。要验证HTTP链路：

1. 在可信局域网运行 `BFF_HOST=0.0.0.0 npm run bff`（PORT默认3001）。
2. 将 `.env.example` 复制为 `.env.local`，设置EXPO_PUBLIC_DATA_MODE=bff和手机可达的电脑局域网地址EXPO_PUBLIC_BFF_URL。
3. 重新运行 `npx expo start --go --clear`，手机和电脑同网。
4. 关闭BFF后刷新应显示错误；不能仍然伪装请求成功。

本服务用于本地MVP演示和可选HTTP联调，允许本地Web预览跨域。部署、生产环境、登录/限流设施和上线验证不在当前任务范围。未进行上游访问，未宣称实时API连通；真实接入研发按成功请求/schema完成协议适配、响应解码、字段映射与缓存，默认样例演示无需等待该项。


## 实体接口

- `GET /v1/catalog/tournament`、`/team`、`/player`：目录与分页来源。
- `GET /v1/entities/tournament/:id`、`/team/:id`、`/player/:id`：详情，kind与summary明确标识类型。
- 目录参数：search（<=100字符）、region（all/CN/Pacific/Americas/EMEA）、level（all/S/A/B/C）、year（all或4位年份）、status（all/upcoming/live/completed/active/dissolved/retired）、role（all/player/coach/manager）、country（all/中国/韩国/日本）、page>=1、pageSize=1..50（默认6）。不适用的维度保持all。
- 以上是本项目样例契约；不是上游查询参数。未知参数400，未知/类型不匹配实体404，live模式503；所有成功响应带source。
- 样例履历使用UTC半开区间[from,until)，历史人员比赛以比赛开始时间判定归属。

## 四详情核心适配与预览

默认 `BFF_DATA_MODE=sample` 同时提供两组明确隔离的数据：既有/v1/schedule、/v1/catalog、/v1/entities与/v1/matches保持合成演示；新增端点提供已录制真实响应，不发生自动fallback。

| GET路径 | 内容 |
| --- | --- |
| /v1/recordings | 四份可用录制详情索引，含真实kind/id/name和录制日期 |
| /v1/adapted/{team\|player\|tournament\|match}/:id | 经过输入/输出schema校验的核心详情；source.mode=recorded |

adapter仅读取api-samples四份本地JSON。来源日期2026-12-10、非实时，不伪造精确更新时间。未知枚举保留原码；图片仅存相对路径；未录制关联禁用跳转。详见CORE_FIELD_MAPPING.md。

读取或转换失败返回502 RECORDING_INVALID；未知ID404；额外查询参数400；方法错误405。live模式仍统一503，health.upstreamConnected仍false。无上游调用、缓存/轮询、部署变更。

客户端按上方配置bff模式，赛程页点击“已录制真实详情 · 非实时”。可以查看四份资料、赛事报名名单中的erde以及其所属Leviatán；比赛关联赛事/双方战队未录制，显示不可用，不跳转到合成档案。
