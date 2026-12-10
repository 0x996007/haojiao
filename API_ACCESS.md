# 上游接入索引（2026-12-10）

源站`https://web.haojiao.cc/`；API基址`https://api.haojiao.cc/wiki`；无畏契约game_id=`t2Ud5pOQlscKLbRC`。

## 已核验并接入

| 上游方法/路径 | 参数/结果 | 范围 |
| --- | --- | --- |
| POST /api/v2/match/list_index | game_id, zone_id:[], level:[], start_time/end_time毫秒, platform:h5；data数组 | 主页面当天/所选周；BFF周内筛选分页，非全历史分页 |
| POST /api/v1/match/list_visitor | game_id,page,page_size,zone_id:[],level:[],match_status:[],sort_by_start_time:1升序/2降序,platform:h5；data.count/list | 正常完整赛程，默认全状态降序；不二次分页 |
| GET /api/v1/hot/tournament_recommend | game_id；data数组，unique_id为赛事ID | 正常首页热门赛事及真实详情跳转 |
| POST /api/v1/team/list | game_id,page,page_size,team_name搜索；data.count/list | 战队目录 |
| GET /api/v1/player/list | game_id,page,page_size,player_name搜索；data.count/list | 选手目录 |
| POST /api/v1/tournament/list | game_id,page,page_size,tournament_name搜索；data.count/list | 赛事目录 |
| GET /api/v1/team/base | team_id | 基础详情 |
| GET /api/v1/player/base | player_id（person ID） | 基础详情/当前队伍 |
| GET /api/v1/tournament/base | tournament_id | 基础详情/规则/地图池/报名名单 |
| GET /api/v1/match/battle_detail | match_id | 对阵/系列比分/BP |
| GET /api/v1/match/get_valorant_round | match_id,platform:h5；data.all/list/duel_stats | 正常比赛详情单图比分、回合、全场/单图/攻防统计；本轮未接duel_stats |

日历已接正常页面：POST `/api/v1/match/match_calendar`，默认体`{game_id,date:["YYYY-MM",...],platform:"h5"}`；返回`data[].date/calendar_info[{day,count}]`。筛选使用 `levels`/`zone_ids`（区别于列表单数参数）及相邻三个月北京时间起止毫秒；未筛选时不带时间范围。缺失月份/天不补0；不按比赛状态筛选。已验证默认非空、CN/S空响应及Pacific/A非空。

## 待核验调用（发现定义≠接通）

- 登录版 `/api/v1/match/list` 不接；游客正常页面使用已验证的 `list_visitor`。
- 赛事：GET `/api/v1/tournament/series_list`。
- POST `/api/v1/match/get_valorant_round_batch` 用于其他页面批量记录；本轮详情复用原站单场 GET，不调用批量接口。
- 档案统计：POST `/api/v1/tournament/get_valorant_stats`、`/api/v1/player/get_stats`。
- 其他比赛/前瞻、阵容、生涯、荣誉、设置等从正常页面调用补验，不按路径名称猜参数。

## 请求与证据

- `server/upstream/client.ts`已有公共协议头与JSON/AES-CBC解码、固定域名/白名单、业务码与错误检查。新路径需经核验加入白名单。无需用户Cookie/Token；403/429不重试，不输出协议值。
- `tools/prepare_upstream.py`从首页当前script引用准备本地bundle，`HAOJIAO_BUNDLE_PATH`可指定；原文件和协议仅存忽略的work/。版本记录`work/upstream/source.json`；过期时重新核对，勿硬编码发布URL。
- 公开调用线索：app模块120/17定义接口，242/161提供赛程hook/筛选默认值，mobile模块3461调用周赛程/日历。只按需定位片段，勿全量输出bundle。
- 本轮调用依据：公开app模块242的B赛程hook、mobile完整赛程`isSchedule`调用；mobile日历`levels/zone_ids`与月份边界；app模块17.G/mobile热门赛事调用。原站日历渲染将缺失值显示0，但响应未证明等同无比赛，本项目保留未知。
- `reference/full-schedule-verification.json`与`reference/schedule-routes-verification.json`：完整分页/排序/筛选、日历空与非空、热门赛事及首项详情；复验脚本`tools/verify_full_schedule.ts`、`tools/verify_schedule_routes.ts`（随机端口自动关闭）。
- `reference/upstream-verification.json`：周范围请求/日历请求与数量；`live-bff-verification.json`：四详情链路；`main-live-verification.json`：当天赛程、目录前两页/详情；`live-filter-verification.json`：代表搜索/筛选。
- `api-samples/`四详情原响应；`api-samples/verified/`消费字段投影。都为录制测试材料，不是实时数据。
- 只读复验脚本：`tools/verify_main_live.ts`、`verify_live_filters.ts`、`verify_schedule.ts`、`verify_live_bff.ts`；Node用`--use-env-proxy --import tsx`，部分脚本需HAOJIAO_BUNDLE_PATH。常规npm test不访问上游。

原站代表入口：`/m/wiki_home/{game_id}`、`/m/match/{game_id}/y2SNJJJmRwwrlTg7`、`/m/tour/{game_id}/aJ2a9NTGusnpq6cm`、`/m/team/{game_id}/1dcrEchr3gawICgu`、`/m/player/{game_id}/rYivH2wSFKWYTIPj`。这些仅为已验证样本，不是硬编码业务清单。

## 比赛数据核验（2026-12-10）

- 原站app模块17.Q定义 GET `get_valorant_round`；common比赛数据hook发送`match_id,platform`，同一响应提供全场与单图，切换地图/攻防不追加请求。正常BFF路由`/v1/live/match-data/:id`独立于核心资料，失败不返回样例。
- `list[].unique_id`是单图记录ID，`map.map_id`是地图实体ID；`box_number`为图序；`main_score.total/guest_score.total`为单图回合比分，绝不覆盖系列比分。`round_detail`数组位置为回合序，未知条目保留位置、不补假回合。
- common转换核验：`win_team` 1主/2客；`win_camp` 2攻/1守；`mode` 1时间/2爆能器爆炸/3消灭/4拆除。选手`side_stats.list[].side`反而为1攻/2守，独立转换。
- 选手链接用`player_info.person_id`，姓名优先`career_info.id_name`；本场归属用`is_main`，不查现役阵容。`all`直接作为全场汇总；`side_stats.available`为false时不补全场值。百分比已经是百分数，不乘100；展示Rating两位、ACS/ADR/比例一位（存储保留响应精度）。
- 对照原站转换：差值优先`plus_minus`否则仅在K和D均存在时K−D；多杀为可用two+three+four+five；Ace为five；Clutch为可用1v1至1v5次数之和。缺任一分项保留null，不把null当0。原站存在的单图聚合逻辑未移植，本项目全场缺失就提示缺失。
- `reference/match-data-verification.json`保存已结束三图与未开始空态的真实BFF结果摘要；`tools/verify_match_data.ts`复验并自动关闭随机端口。`api-samples/verified/match-data.json`是消费字段录制，仅供测试。未验证所有比赛状态，未接对位、装备经济/击杀时间线，不宣称完整详情已对齐。


## 比赛前瞻

- 原站 common 前瞻 hook 通过 GET 调用 `/api/v1/foresight/` 下的 `fight_big_match`、`recent_big_match`、`valorant_player` 和 `valorant_map`，参数均为 `match_id, range`。前两者请求 `recent_10` 后切片。后两者独立接受 `season / recent_5 / recent_10`，以服务器样本为准。
- 选手八项是 Clutch、ACS、ADR、HS%、FK/R、A/R、D/R、K/R。每回合阵亡以及可用的原站总量换算使用上游回合数。特工选用次数来自 `hero[].times`。地图比较使用对应胜场和样本数，零分母显示未知。历史胜负由当场队伍 ID 与系列比分决定。
- `reference/match-preview-verification.json` 保存三范围及空态的实测摘要。四个模块近10场均从正常 repository 经随机端口 BFF 验证。交手非空及历史地图/回合胜率汇总尚待复验。


## 赛事目录与阶段

- 原站 mobile 赛事目录使用 `POST /api/v1/tournament/list`，筛选为 `zone_ids[]`、`levels[]`、`year[]`（字符串）、`tournament_status[]`（数字），同时发送 `platform:h5` 与 `start_time_sort:desc`。代表组合 CN/S/2026/已结束实测返回3项。应用目前提供已知单选项，动态筛选配置待接。
- `GET /api/v1/tournament/stage_with_group` 使用 `game_id,tournament_id,platform:h5`。积分 `GET /api/v1/tournament/integral/table/v2` 使用 `tournament_id,stage_id`，按响应分组 ID 关联。积分计算用已提供的胜、负、平次数与对应倍率，缺值保留未知。已核验晋级枚举 1 待定、2 晋级、3 淘汰，尊重显示开关和原始排序。
- 对阵使用游客 `POST /api/v1/match/list_visitor`，发送赛事、`stage_ids`、可选 `group_id` 和分页。直接显示响应轮次与比赛链接。原站图形对阵调用 `GET /api/v1/tournament/stage_with_bracket`（`stage_id,group_id`），代表淘汰赛返回 null，完整图形结构待取得非空样本。
- `reference/tournament-stage-verification.json` 记录真实 repository→BFF→上游结果，`tools/verify_tournament_stage.ts` 使用随机端口并在结束后关闭。


## 赛事结果与统计

- 冠军读取 `GET /api/v1/tournament/base` 的 `champion_info`，已核验战队型冠军。名次和各名次奖金通过 `GET /api/v1/tournament/get_bonus?tournament_id=…`。并列名次保留原文，金额与币种保留原文，空字符串及 `-` 为未提供。
- 基础选手统计使用 `POST /api/v1/tournament/get_valorant_stats`，请求 `{tournament_id:[id],full:false}`。使用 person ID、赛事响应里的队伍和指标，保持响应单位和精度。没有按单场重新计算。
- `stage_with_bracket` 四个定向样本均返回 null。BFF 与赛事详情已接；非空分支按公开前端的元素类型和 `source.cell/target.cell` 展示连接，合成测试覆盖显式节点与连接，真实非空图和原站几何布局待样本。规则、阶段名和对阵列表均不用于生成连线。
- `reference/tournament-results-verification.json` 为真实链路验证摘要，复验脚本 `tools/verify_tournament_results.ts` 结束时关闭临时服务。

## 战队与选手档案

- 战队目录 POST `team/list` 用 `zone_ids[]`、`operate_status`（1现役/2解散），选手 GET `player/list` 用 `career_type`（1选手/2管理）。国家使用 POST `national/list` 的 `select_parent_national:true,platform:h5,parent_id?` 拉取真实选项，再用 POST `player/list_by_national` 的 `national_names[],game_id,player_name`。按原站响应的 players/managers 筛选并由 BFF 分页。选手目录的 `zone_id` 不用于国家筛选。
- 战队 GET `team/roster` 返回 active/former/organization 三组。选手 POST `player/career_info` 使用 person ID、`platform:h5` 及 `career_relation:[1,2,3]`。历史队伍与日期直接取对应记录，保留缺失、未知和上游“至今”。
- 荣誉使用 GET `team/reward` 与 GET `player/achievement`，按 owner ID、平台和分页。关联赛程使用 POST `match/list_visitor`（team_id）及 POST `match/get_valorant_player_match`（player_id）；选手端可能出现 count=0 但 list 满页，按实际页判断是否继续。双方使用历史对阵 CAMP。
- GET `team/get_stats` 使用 team_id 与 full:false，返回地图场数、胜场与阵容组合。GET `player/get_valorant_hero_data` 使用 player_id、platform:h5 和 full:false，返回上游总计与特工数据，保留缺失及原精度。未接按赛事、日期切换的进阶范围。
- GET `player/get_prosettings` 使用 player_id。验证 erde 空响应与 aspas 五组非空设置。只展示与请求 person ID 匹配的公开参数，未核验枚举保持原值。
- `reference/profile-verification.json` 记录正常 repository/BFF 的实测摘要，`tools/verify_profiles.ts` 使用随机端口并自动关闭。

## 公用资源和比赛同步

- 原站公开资源 CDN 为 `https://files.haojiao.cc`。验证队徽、头像和地图的真实 `/cms/` 图片为 HTTP 200。适配器仅规范化已校验域名和 `/cms/`、`/wiki/` 栅格路径。页面加载失败显示文字占位。
- 可见进行中比赛使用原有 `battle_detail` 按 ID 同步，比赛详情在前台且打开比赛数据页签、全局防剧透关闭时同步 `get_valorant_round`。轮询周期30秒，前后台状态和路由焦点一起判断。关闭自动刷新后可按需重试。
- `reference/live-alignment-verification.json` 及 `tools/verify_live_alignment.ts` 记录四菜单、关联 ID、比分与资源对照。真实前后台与滚动触发时机由 Expo Go 验收。
