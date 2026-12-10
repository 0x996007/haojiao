# 字段映射风险速查

可执行契约以`server/adapters/recorded.ts`、`server/upstream/live-list.ts`及`src/data/{contracts,recorded-contracts,live-contracts}.ts`为准；完整sample DTO不等于上游契约。live详情复用核心adapter，校验返回ID与请求ID一致。

| 源字段 | 处理/约束 |
| --- | --- |
| team unique_id/name_main；player unique_id/career_id_name | 稳定ID与名称；person ID不能换成career ID |
| 目录team_id/team_name、unique_id/id_name、tournament_id/display_name | 各自ID/名称；总数取data.count，不取本页长度 |
| tournament display_name/name_main；series_info/second_series_info/tournament_group_info | 空显示名用真实届次/系列/分组字段组合，不把年份单独当赛事名 |
| match_start_time | 毫秒转UTC，显示Asia/Shanghai；日期精度字段不强补零点 |
| match_status | 公开枚举0未知、1未开始、2进行中、3结束、4延期、5取消；BO仅映射实见1/3/5，其他未知 |
| versus_info main/guest_camp与score | 空队伍待定，比分数字字符串转整数，空值保留null、非法值拒绝；系列比分不是单图回合比分 |
| map_bp.actions | 保留顺序和BAN/PICK/REMAIN；map_id与linked_game_id分开；不伪造单图数据 |
| team_participant.initial/sub/coach_list | person_info.person_id用于跳转，career_info.career_id单存；赛事报名名单≠当前阵容 |
| player.team_info | 仅本次当前归属，不倒推历史；Membership需真实起止时间 |
| 空赛区/等级/其他枚举/统计 | 未提供或未知，不从国籍/比分猜值，不把null改0，不自造公式 |
| icon相对路径 | CDN规则待正常请求验证，当前文字占位 |

source区分sample/recorded/live；live receivedAt（列表updatedAt）为BFF接收时刻，不是上游业务更新时间。日历缺失月份/天数不推断0场。核心详情保留多阵营数组，当前列表adapter遇多队阵营明确拒绝，不静默截断。错误不回退录制或合成数据。
