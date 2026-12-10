# 项目目标与交接

Expo + React Native + TypeScript 的无畏契约赛事手机演示MVP。**剩余主线是接入真实数据，与 https://web.haojiao.cc/ 的范围内页面、字段、筛选、排序、统计口径及关联跳转对齐。** 不是继续扩写样例或重新搭框架。

## 范围

- 四菜单：赛程 → 赛事 → 战队 → 选手；比赛详情为关联页。
- 保留比赛内地图/BP/回合/特工/统计，及实体档案内生涯、历史归属、荣誉、赛程、游戏设置。
- 不做广场/社交/投票/完整登录；转会、地图、特工、全局统计四个独立模块已取消。
- UI沿用Material Design 3 / React Native Paper，不复刻原站外观。用户用Expo Go验收；不做Xcode/Android SDK/模拟器、部署/上线/生产/商店验证。
- 真数据缺失明确提示；sample只供显式开发演示，不能作为真实接入完成的证据。

## 已有实现

- `npm start`：live BFF + Expo Go，自动LAN地址；默认北京时间今天。端口冲突检查、子进程IPC就绪与退出清理已修复。
- 主赛程：每日沿用真实周列表；完整赛程已接游客接口上游分页/时间排序/赛区等级状态筛选；跨月日历计数与热门赛事已进入正常页面。缺失日历计数显示未知。
- 赛事/战队/选手目录支持真实搜索与上游分页。赛事目录支持赛区、等级、年份、状态，战队支持赛区及运营状态，选手支持身份及地区下钻至国家。
- 四类核心详情：真实基础资料、赛事报名名单/规则/地图池、比赛系列比分/BP及关联ID跳转。比赛正常详情新增真实单图比分、回合概览、全场/单图/攻防选手统计，复用StatsTable；前瞻已接入真实交手、近期状态、选手与特工及地图对比。live核心资料仍复用RecordedScreen，不等于全部子页已对齐。
- 赛事详情新增真实阶段、分组、积分与分页对阵，复用比赛卡片。冠军、最终名次、奖金及基础选手统计已接。对阵图空态已接，真实非空图与布局待验证。

- 战队和选手详情已接真实阵容、生涯归属、荣誉、关联赛程、地图及特工统计和游戏设置，历史不从现役阵容推断。

- 队徽、头像与地图已接公开 CDN。前台可见的进行中比赛自动刷新，后台暂停。四菜单已完成代表样本的 BFF 对照。

## 代码入口与按需阅读

| 用途 | 位置 |
| --- | --- |
| 请求/解码/列表/详情适配 | `server/upstream/`、`server/adapters/recorded.ts` |
| 契约/查询/repository | `src/data/`；核心真实详情为`recorded-contracts.ts` |
| 页面与路由 | `src/features/`、`app/`；真实目录`entities/LiveDirectoryScreen.tsx`，真实详情`recordings/RecordedScreen.tsx` |
| 启动/回归 | `tools/start-live.mjs`、`server/index.ts`、`tests/` |
| 下一项/当前验证 | [PLAN.md](PLAN.md) |
| API证据/字段风险 | [API_ACCESS.md](API_ACCESS.md)、[CORE_FIELD_MAPPING.md](CORE_FIELD_MAPPING.md) |
| 启动方法 | [README.md](README.md) |

新会话先读本文件与PLAN，检查git和对应代码；其余按任务读取，勿全量读取fixtures、公开bundle或历史聊天。既有大量改动未提交，保留用户修改。
