# 核心字段映射 · 四详情录制适配

本轮只消费仓库已有的 `api-samples/{team,player,tournament,match}.json`，不发送上游请求，不实现在线签名/解码。录制日期为2026-12-10（证据：既有录制端点与API_ACCESS.md），精确采集时刻及上游更新时间未知。`source.mode=recorded`，与合成 `sample`、未来 `live` 分开。

## 契约边界

已有完整演示DTO要求赛区、状态、BO、地图比分等字段，但录制响应不足以证明这些枚举和数据。新增独立的核心详情DTO（`src/data/recorded-contracts.ts`），由BFF adapter输出；不把缺失值填入假数据，也不覆盖合成样例详情。客户端通过“已录制真实详情”入口预览四份记录。现有赛程/目录接口继续返回带sample来源的合成数据。

| 领域 | 已核验路径（均相对data） | 核心DTO / 处理 |
| --- | --- | --- |
| 公共包络 | code、data | code必须200，data按各详情schema校验；错误包络/类型漂移拒绝，不回退 |
| 战队标识 | unique_id、name_main、name_short | id、name、shortName；稳定ID不改写 |
| 战队资料 | introduction / describe、zone_name、city、establish_date_str、dismiss_date_str | description、regionLabel、city、foundedOn、dissolvedOn；空字符串→null，日期不附加时刻 |
| 战队状态 | operate_status=1 | statusCode保留原码，未据单一响应推断“在役”枚举 |
| 选手标识 | unique_id、career_id_name、real_name | id为person ID，name为职业昵称，realName为姓名 |
| 选手资料 | nationality、position、introduction / describe、is_retire、is_inactive | country、position、description、retired、inactive；空文本→null，不把空位置猜成角色 |
| 当前队伍 | team_info.team_id/team_name/team_name_short | currentTeam引用，仅录制时的关联，不推导历史membership |
| 赛事标识 | unique_id、display_name、name_main | id、name、edition；name_main是“2026”，不作为赛事名称 |
| 赛事资料 | introduction、rules_introduction、operator、place、level、total_bonus | description、rules、organizer、location、levelLabel、prize；空奖金为null，等级原文保留 |
| 赛事时间 | start_date、end_date、time_accuracy | startDate/endDate保持日期精度，timeAccuracyCode原码；不猜时区/零点 |
| 赛事赛区/状态 | zone.name、operation_status=2 | regionLabel原文“全球（Global）”；statusCode保留原码，不强塞CN等枚举 |
| 地图池 | maps[].map_id/name_zh/name_en/icon | 独立mapId与显示名称/资源路径，不创建地图详情入口 |
| 参赛队伍 | team_participant[].team_id/team_name/team_name_short | participants[].team引用；合作小组也保持源ID与名称 |
| 参赛人员 | initial_list/sub_list/coach_list[].person_info.person_id；career_info.career_id/career_id_name/position | person.id用于人员引用；careerId单独保存，不能混作person ID；名单类型只说明此赛事名单，不声明现役/历史生效时间 |
| 冠军 | champion_info=null | 当前无已录制冠军；不凭operation_status推断比赛完结或冠军 |
| 比赛身份 | match.match_id、tournament_info.tournament_id/display_name | id/name、tournament引用；录制比赛所属赛事与另一份赛事详情不同，禁止错接 |
| 比赛阶段 | match.stage_info.stage_name、schedule_name | stageName、roundName，分别保存 |
| 比赛时间 | match.match_start_time=1796889600000 | startsAt=2026-12-10T08:00:00.000Z；毫秒时间戳转UTC，UI显示北京时间 |
| 比赛枚举 | match_status=2、match_num_type=3 | statusCode、formatCode原码；暂不声称已验证完整状态/BO含义 |
| 对阵 | versus_info.main_camp/guest_camp[].participant_id/name_main/name_short | home/away引用数组，不将多方对阵截成一个队伍；participant_type仅接受本样例已见的1 |
| 系列比分 | versus_info.main_score/guest_score（字符串“1”） | homeScore/awayScore转非负整数；空字符串/null→null，非法字符串拒绝；不是地图回合比分 |
| BP | map_bp.available、actions[].sequence/action/map_id/map_name_zh/map_name_en/linked_game_id/operator_team_id | bpAvailable、veto；action保留BAN/PICK/REMAIN；mapId与gameId分开；空操作队伍为null，不伪造地图比分 |
| 图片 | icon及嵌套icon路径 | 仅保留源相对路径，不猜CDN域名；本轮继续文字占位，不请求远程图片 |

## 缺失项与未接通部分

| 页面范围 | 缺口 / 当前行为 |
| --- | --- |
| 赛程/日历、三类目录 | 没有录制列表响应；保持合成样例与来源标记，不把4份详情拼成真实赛程 |
| 比赛详情 | 无单图比分、回合、选手统计、交手/前瞻响应；显示未录制，不填合成值 |
| 赛事深层页 | 阶段拓扑/积分/名次/统计未录制；规则原文可展示，不能解析介绍文本来编造结构化赛制 |
| 战队 | 当前阵容、历史归属、荣誉、统计、赛程未录制；不把赛事报名名单当现役阵容 |
| 选手 | 历史归属、荣誉、统计、赛程、游戏设置值未录制；is_show_prosettings只为入口标记，不能等同已有参数 |
| 关联入口 | 仅本次四份核心详情中存在的kind+id启用跳转；其余显示“详情未录制”，不链接合成同名实体 |
| 未知枚举 | 原值保留，UI说明状态/赛制待核验；不从抓取日期、比分、国籍或赛事名称推断状态/赛区 |

## 验证策略

每份真实录制经输入schema→纯adapter→输出schema；测试错误业务码、缺失必填ID、嵌套类型漂移、空字符串/null、毫秒时间、比分转换、person/career ID区分、BP地图/对局ID区分及已录制关联可达性。BFF读取/适配失败返回502，参数错误400，未知记录404；live仍503，不静默回退。
