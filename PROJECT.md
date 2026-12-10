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
- 主赛程：真实周列表、每日/所在周、代表筛选、周内分页；不是全历史完整列表。
- 赛事/战队/选手目录：真实搜索、上游分页；高级筛选未接。
- 四类核心详情：真实基础资料、赛事报名名单/规则/地图池、比赛系列比分/BP及关联ID跳转。**深度数据仍缺失。** live详情目前复用简化的RecordedScreen，不等于完整子页已对齐。
- 完整统计/前瞻/阶段等UI样板仍在sample模式，后续复用并接真实接口，不用假值填充live。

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
