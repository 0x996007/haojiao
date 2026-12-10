> 有效范围：赛程、赛事、战队、选手及比赛详情。独立转会/地图/特工/全局统计接口不再列为接入任务；保留页面内部需要的统计接口仍需核验。

# 数据与接口契约

当前版本为演示MVP；本文件保留真实接入的研究证据和待办，不要求全量接入后才能演示，不包含部署、上线或生产验证。

## 当前可用数据

基地址：`https://api.haojiao.cc/wiki`。四个详情样例已验证匿名读取：HTTP 200且业务code 200；不使用用户Cookie/Token。样例位于api-samples/，请求摘要见summary.json。成功样例不代表其他接口、限流与生产使用条件均已验证。

| 方法/路径 | 参数 | 样例 | 状态 |
| --- | --- | --- | --- |
| GET /api/v1/team/base | team_id | team.json | 已通过 |
| GET /api/v1/player/base | player_id | player.json | 已通过 |
| GET /api/v1/tournament/base | tournament_id | tournament.json | 已通过 |
| GET /api/v1/match/battle_detail | match_id | match.json | 已通过 |

网页请求使用公共头：x-hj-timestamp、x-hj-nonce、x-hj-os、x-hj-sign、x-hj-version。application/json直接解析，text/plain按网页公开响应格式解码；两种格式统一校验业务code。协议适配放BFF，不放UI。

`tools/probe_haojiao_api.py` 是有限的只读验证脚本，非生产客户端。它读取公开bundle提取协议参数，只检查四个固定详情，无自动重试或登录凭据。

```sh
mkdir -p work/api-check
# 从公开首页核对实际app脚本URL，下载至work/api-check/app.js；不要猜版本路径。
python3 tools/probe_haojiao_api.py --bundle work/api-check/app.js --out work/api-results
```

本次可复现脚本来源：`https://web.haojiao.cc/releases/20261210092839-2b2d534/js/app.a887d5d1dbbb5f8ff80c.js`，可能过期。需要Python3、openssl和正常网络，使用本机代理配置；诊断网络时不擅自修改系统代理。

## 按模块补齐接口

下表是公开脚本已发现定义，**尚未验证完整参数/成功响应**。不要按路径名猜分页或枚举。只有成功请求、字段校验、页面对照都完成后才标记接入。

| 模块 | 方法/路径 | 下一步 |
| --- | --- | --- |
| 首页/赛程 | POST /api/v2/match/list_index；POST /api/v1/match/match_calendar；POST /api/v1/match/list；POST /api/v1/match/list_visitor | 日期/时区、筛选、分页、状态 |
| 赛事目录 | POST /api/v1/tournament/list；GET /api/v1/tournament/series_list | 年份、赛区、等级、系列、状态 |
| 赛事阶段 | GET /api/v1/tournament/stage_with_group；GET /api/v1/tournament/integral/table/v2 | 组别、积分规则、阶段关联 |
| 战队/人员 | POST /api/v1/team/list；GET /api/v1/player/list | 搜索、身份、地区、分页 |
| 回合 | POST /api/v1/match/get_valorant_round_batch | match_ids、地图/回合关系、缺失情况 |
| 赛事/选手档案内统计 | POST /api/v1/tournament/get_valorant_stats；POST /api/v1/player/get_stats | 样本范围、最小回合、排序、聚合字段 |

阶段对阵、战队深度页、选手生涯/荣誉/设置、比赛前瞻的完整调用链仍需按页面补验。发现名字不等于可用契约。

每个接口台账记录：页面ID、方法/URL、参数类型/默认值/枚举、分页游标、排序、成功/空/失败响应schema、源字段→显示字段、时间单位/时区、样本口径、资源URL规则、刷新能力、证据文件、验证状态。

## 领域数据

| 模型 | 关系和约束 |
| --- | --- |
| TournamentSeries / Tournament / Stage | 系列→赛事→阶段，保留赛区、等级、赛制、时间精度 |
| Match / MatchMap / Round | 比赛→地图→回合，系列比分与回合比分分开 |
| MapVeto | 队伍、Pick/Ban/决胜图、顺序 |
| Team / Person | 稳定ID、中英名/简称/别名、图像、角色 |
| RosterMembership | 归属时间区间与角色，不能覆盖历史；不开发独立转会事件流 |
| PlayerMapStats | 某场某图某人的原始统计，可按攻防拆分 |
| Standing / Placement | 阶段积分与最终排名分离，不硬编码单一赛制 |
| Map / Agent 引用 | 仅为比赛地图、赛事地图池和常用特工提供正确名称/资源引用；不开发独立目录、详情或技能页面 |
| StatsScope / Aggregate | 时间/赛区/赛季/阶段、最小样本、指标、样本量、更新时间 |

以源数据为准，不重算或改变Rating/ACS/KAST等公式；比例聚合必须按原口径。unknown/null/未采集与0分开。时间转换不改变原开始时刻。资源相对路径的前缀必须从正常网页请求核验，不能猜域名。

## 实施和质量门槛

- BFF保留upstream字段原样快照，向客户端提供稳定DTO；参数/响应runtime schema校验。
- query key包含实体、所有筛选、排序、分页与范围；服务端全结果集排序。
- 缓存按数据变化频率配置，记录updatedAt与stale；TTL和轮询间隔在验证后确定，不臆造SLA。
- 比分、单图、表格按同一快照协调，避免混用新旧响应；后台暂停可见页轮询，前台刷新。
- 网络错误、HTTP错误、业务错误、解码失败、schema漂移分别记录；日志脱敏，不静默造数据。
- 固定样例用于测试和当前MVP显式演示；未来接入真实查询时仍区分来源，样例不能冒充最新比分。
- 真实接口研发只验证当前接入范围的参数、响应和字段映射。被拒绝时停止该请求并记录，不以更换身份绕过。

## 当前实现契约与BFF（2026-12-10）

已建立 `src/data/contracts.ts`：Match、MatchMap、Round、PlayerStats、ScheduleQuery、Schedule、MatchDetail及source来源；Zod进行运行时校验。UTC存储/北京时间展示，系列比分与地图回合分开，统计允许null，前瞻口径在UI标明合成示例。

`src/data/fixtures.ts` 为demo-v1合成样例；不从录制响应推断未经核验的枚举。`repository.ts`显式选择sample或bff，TanStack Query key包含筛选、日期、分页和模式。样例不轮询；错误不回退。

BFF已实现赛程/详情样例HTTP接口，以及四个已有录制响应的只读端点（标记recorded）。见server/README.md。四个录制响应已完成核心字段adapter与已消费字段的嵌套schema，详见CORE_FIELD_MAPPING.md。在线请求协议、响应解码、深层指标及必要缓存仍待实现，不涉及生产连接验证。本轮未调用上游接口，未验证新增上游契约。

前瞻八项、范围与地图攻守是可交互样板数据结构，非已核验上游前瞻契约；接入该真实接口时须按成功响应校正。回合弹层仅展示样例回合序号/胜方/攻防，装备与击杀时间线未实现。


## 赛事／战队／选手样例契约

`entity-contracts.ts`新增三类目录/详情、阶段/名次、阵容归属区间与统计摘要；均为本项目演示DTO，未经核验部分不声称上游正式schema。`identities.ts`统一队伍与选手名称；`entity-domain.ts`先过滤后分页，并以UTC有效区间关联历史比赛。

BFF新增 `GET /v1/catalog/{tournament|team|player}` 和 `GET /v1/entities/{kind}/{id}`。目录参数search、region、level、year、status、role、country、page、pageSize全部进入query key；参数由Zod验证。客户端数据源仍显式sample/bff切换，服务live模式仍503，未在本轮访问上游。

全部比赛关联的赛事、队伍与选手ID已通过样例关系完整性测试。冠军/名次/荣誉指向同一赛事和队伍；现役阵容与历史归属分开，不使用当前队伍倒推历史。

## 录制核心详情adapter

本轮无网络请求。新增server/adapters/recorded.ts、server/recordings.ts及src/data/recorded-contracts.ts，将已有四份解码后的响应适配为核心详情；不是在线抓取，也未验证公共协议头/解码的服务端实现。字段级证据和未接通范围见CORE_FIELD_MAPPING.md。

同一BFF提供分开的来源：/v1/schedule及原有目录/详情仍sample；/v1/recordings和/v1/adapted/:kind/:id是recorded；/v1/recorded/:kind仍是原始录制。所有录制结果标注非实时，缺失深层字段不拿合成数值补齐。关联仅按真实kind+id匹配已录制详情。
