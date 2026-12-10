# 号角非社交版 · Expo App

将 [号角 Web](https://web.haojiao.cc/) 的非社交部分高保真移植到 Android / iOS：保持 UI 风格、菜单层级、信息结构、数据内容与统计口径一致，用原生组件实现。

## 开发入口

先读 [AGENTS.md](AGENTS.md)，再读 [PROJECT.md](PROJECT.md) 与 [PLAN.md](PLAN.md)。按当前阶段执行，完成后更新计划，不需要依赖任何旧对话。

| 文档 | 唯一职责 |
| --- | --- |
| [PROJECT.md](PROJECT.md) | 产品范围、菜单/页面、UI保真标准、架构 |
| [PLAN.md](PLAN.md) | 阶段任务、交付物、验收、当前进度与下一步 |
| [API_ACCESS.md](API_ACCESS.md) | 数据模型、接口覆盖、样例、接入约定 |
| [TOOLS.md](TOOLS.md) | 工具/skill建议、环境补齐、验证与发布手段 |
| [AGENTS.md](AGENTS.md) | Codex执行规则 |

## 运行

```sh
npm ci
npm start
npm run ios       # 需要完整Xcode及模拟器
npm run android   # 需要Android SDK及模拟器/设备
npm run web       # 辅助预览，不替代双端验证
npm run typecheck
npm run lint
```

已存在 Expo Router + TypeScript 空白工程，当前白屏是正常状态；业务功能未实现。版本以 package.json / package-lock.json 为准，不重复初始化工程。

开发用 Development Build；安装配置见 TOOLS.md。当前 ios/android 脚本只启动开发服务，不负责生成原生开发包。新脚本只在实际配置完成后补入 README。

## 在新对话中开始

> 阅读项目文档，执行 PLAN.md 当前阶段。保持号角 Web 非社交部分的 UI、菜单结构、字段和数据口径，不做重新设计。先检查现有工程与待办，完成本阶段验收后更新 PLAN.md；遇到单项阻塞继续可独立完成的任务。
