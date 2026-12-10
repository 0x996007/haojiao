# 上游接入索引（2026-12-10）

源站`https://web.haojiao.cc/`；API基址`https://api.haojiao.cc/wiki`；无畏契约game_id=`t2Ud5pOQlscKLbRC`。

## 已核验并接入

| 上游方法/路径 | 参数/结果 | 范围 |
| --- | --- | --- |
| POST /api/v2/match/list_index | game_id, zone_id:[], level:[], start_time/end_time毫秒, platform:h5；data数组 | 主页面当天/所选周；BFF周内筛选分页，非全历史分页 |
| POST /api/v1/team/list | game_id,page,page_size,team_name搜索；data.count/list | 战队目录 |
| GET /api/v1/player/list | game_id,page,page_size,player_name搜索；data.count/list | 选手目录 |
| POST /api/v1/tournament/list | game_id,page,page_size,tournament_name搜索；data.count/list | 赛事目录 |
| GET /api/v1/team/base | team_id | 基础详情 |
| GET /api/v1/player/base | player_id（person ID） | 基础详情/当前队伍 |
| GET /api/v1/tournament/base | tournament_id | 基础详情/规则/地图池/报名名单 |
| GET /api/v1/match/battle_detail | match_id | 对阵/系列比分/BP |

日历已验证但未接UI：POST `/api/v1/match/match_calendar`，默认体`{game_id,date:["YYYY-MM",...],platform:"h5"}`；返回`data[].date/calendar_info[{day,count}]`。缺失月份/天不直接补0，带筛选参数及口径待补验。

## 待核验调用（发现定义≠接通）

- 完整赛程：POST `/api/v1/match/list`、`/api/v1/match/list_visitor`。
- 赛事：GET `/api/v1/tournament/series_list`、`/api/v1/tournament/stage_with_group`、`/api/v1/tournament/integral/table/v2`。
- 回合：POST `/api/v1/match/get_valorant_round_batch`。
- 档案统计：POST `/api/v1/tournament/get_valorant_stats`、`/api/v1/player/get_stats`。
- 其他比赛/前瞻、阵容、生涯、荣誉、设置等从正常页面调用补验，不按路径名称猜参数。

## 请求与证据

- `server/upstream/client.ts`已有公共协议头与JSON/AES-CBC解码、固定域名/白名单、业务码与错误检查。新路径需经核验加入白名单。无需用户Cookie/Token；403/429不重试，不输出协议值。
- `tools/prepare_upstream.py`从首页当前script引用准备本地bundle，`HAOJIAO_BUNDLE_PATH`可指定；原文件和协议仅存忽略的work/。版本记录`work/upstream/source.json`；过期时重新核对，勿硬编码发布URL。
- 公开调用线索：app模块120/17定义接口，242/161提供赛程hook/筛选默认值，mobile模块3461调用周赛程/日历。只按需定位片段，勿全量输出bundle。
- `reference/upstream-verification.json`：周范围请求/日历请求与数量；`live-bff-verification.json`：四详情链路；`main-live-verification.json`：当天赛程、目录前两页/详情；`live-filter-verification.json`：代表搜索/筛选。
- `api-samples/`四详情原响应；`api-samples/verified/`消费字段投影。都为录制测试材料，不是实时数据。
- 只读复验脚本：`tools/verify_main_live.ts`、`verify_live_filters.ts`、`verify_schedule.ts`、`verify_live_bff.ts`；Node用`--use-env-proxy --import tsx`，部分脚本需HAOJIAO_BUNDLE_PATH。常规npm test不访问上游。

原站代表入口：`/m/wiki_home/{game_id}`、`/m/match/{game_id}/y2SNJJJmRwwrlTg7`、`/m/tour/{game_id}/aJ2a9NTGusnpq6cm`、`/m/team/{game_id}/1dcrEchr3gawICgu`、`/m/player/{game_id}/rYivH2wSFKWYTIPj`。这些仅为已验证样本，不是硬编码业务清单。
