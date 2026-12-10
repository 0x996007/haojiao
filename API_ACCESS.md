# 数据与接口契约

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
| 转会 | POST /api/v1/player/transfer | 事件枚举、原队/新队、时间 |
| 回合 | POST /api/v1/match/get_valorant_round_batch | match_ids、地图/回合关系、缺失情况 |
| 统计 | POST /api/v1/tournament/get_valorant_stats；POST /api/v1/player/get_stats | 样本范围、最小回合、排序、聚合字段 |

阶段对阵、战队深度页、选手生涯/荣誉/设置、地图/特工、比赛前瞻的完整调用链仍需按页面补验。发现名字不等于可用契约。

每个接口台账记录：页面ID、方法/URL、参数类型/默认值/枚举、分页游标、排序、成功/空/失败响应schema、源字段→显示字段、时间单位/时区、样本口径、资源URL规则、刷新能力、证据文件、验证状态。

## 领域数据

| 模型 | 关系和约束 |
| --- | --- |
| TournamentSeries / Tournament / Stage | 系列→赛事→阶段，保留赛区、等级、赛制、时间精度 |
| Match / MatchMap / Round | 比赛→地图→回合，系列比分与回合比分分开 |
| MapVeto | 队伍、Pick/Ban/决胜图、顺序 |
| Team / Person | 稳定ID、中英名/简称/别名、图像、角色 |
| RosterMembership / TransferEvent | 归属时间区间、角色与人员变化，不能覆盖历史 |
| PlayerMapStats | 某场某图某人的原始统计，可按攻防拆分 |
| Standing / Placement | 阶段积分与最终排名分离，不硬编码单一赛制 |
| Map / Agent | 基础资料、地图池有效时间、角色与技能实际字段 |
| StatsScope / Aggregate | 时间/赛区/赛季/阶段、最小样本、指标、样本量、更新时间 |

以源数据为准，不重算或改变Rating/ACS/KAST等公式；比例聚合必须按原口径。unknown/null/未采集与0分开。时间转换不改变原开始时刻。资源相对路径的前缀必须从正常网页请求核验，不能猜域名。

## 实施和质量门槛

- BFF保留upstream字段原样快照，向客户端提供稳定DTO；参数/响应runtime schema校验。
- query key包含实体、所有筛选、排序、分页与范围；服务端全结果集排序。
- 缓存按数据变化频率配置，记录updatedAt与stale；TTL和轮询间隔在验证后确定，不臆造SLA。
- 比分、单图、表格按同一快照协调，避免混用新旧响应；后台暂停可见页轮询，前台刷新。
- 网络错误、HTTP错误、业务错误、解码失败、schema漂移分别记录；日志脱敏，不静默造数据。
- 固定样例用于测试和视觉复现，线上展示实时查询；样例不能冒充最新比分。
- 上线前确认完整模块覆盖、请求量策略和生产使用条件。被拒绝时停止该请求并记录，不以更换身份绕过。
