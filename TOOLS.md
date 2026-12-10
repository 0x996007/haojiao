# 工具与技能执行方案

## 推荐的最小工具集

| 能力 | 工具/skill | 用法与启用时间 |
| --- | --- | --- |
| 参照采集 | 当前浏览器控制工具、截图、可见DOM/计算样式 | 阶段01逐页实查，记录布局与交互；登录交给用户 |
| 接口研究 | Python3 + openssl + 现有probe，正常请求的脱敏HAR | 阶段02核对字段/参数，单页小样本验证 |
| App开发 | 已有Expo、React Native、TypeScript、Expo Router | 继续现有工程，Development Build验证原生运行 |
| 数据查询 | TanStack Query、schema验证库 | 在阶段03按SDK兼容性引入；共用缓存/错误模型 |
| 原生绘制 | React Native基础组件，SVG/图表库按需要选择 | 依据原图实现表格、雷达与对阵图，不引入改风格的UI套件 |
| 设备运行 | 完整Xcode+iOS Simulator；Android Studio/SDK/adb | 阶段00补齐；双端真机覆盖网络、生命周期与触控 |
| 质量 | TypeScript、ESLint、契约/单元测试、Maestro E2E | 逐阶段验证；Maestro重点测跨页面核心流程 |
| 视觉对照 | 原站与模拟器截图、图像叠加/像素差分 | 固定尺寸/样本；差异人工分类，输出参照与结果 |
| 构建发布 | EAS CLI、Expo Build/Submit、可选Update | 开发包→内部包→生产包；发布阶段绑定账号/证书 |

优先复用内置工具，不为这次任务额外引入设计平台。Figma仅在有可用源设计稿时有价值；ImageGen不适用于原站高保真素材还原；Sites不是原生App交付工具。浏览器工具只能检查网页，不能代替Android/iOS设备验证。

## 技能建议

[Expo官方Skills](https://docs.expo.dev/skills/)适合开发与发布：路由、数据请求、Development Build、构建与商店提交。使用前按当前目录核验skill名称、适用SDK及安装方式。

官方列出了expo-router、expo-data-fetching及eas-app-stores等能力。本会话插件目录搜索未返回Expo集成，未安装；不将其作为项目阻塞。可在阶段00通过官方安装指引选择项目适用的skill；若无skill，直接使用对应SDK官方文档。Skill只是操作指南，不覆盖项目的UI保真目标。

现有的orca-cli/orca-computer-use仅在实际使用Orca或需要其设备/窗口控制时启用；不要在未使用该环境时强制依赖。skill-installer仅用于明确安装动作，skill-creator只在确实需要维护可复用技能时使用。项目工作规则先由AGENTS.md承担，无需重复创建同内容skill。

## 当前环境与补齐顺序

已存在：Node/npm、Expo Router空白工程、lockfile、typecheck/lint脚本、四个API样例、只读probe。当前配置声明Expo ~58.1.2 / RN 0.88.2，版本兼容性以实际依赖检查为准，不自动升级。

本次检查：xcode-select指向CommandLineTools；未在PATH找到adb、maestro、eas。可能存在未配置安装，阶段00先检查再补装；完整Xcode/iOS模拟器与Android SDK设备运行尚待完成。

1. 检查Node/npm、依赖和Expo兼容性；先跑现有typecheck/lint。
2. 配置完整Xcode及模拟器、Android SDK/adb及模拟器；确认可列出并启动设备。
3. 按SDK兼容方式增加expo-dev-client，创建双端Development Build；不要把Expo Go作为最终验收环境。
4. 按阶段引入测试/图表依赖；配置dev/test/production环境。
5. 发布阶段安装/配置EAS CLI，绑定Expo项目、开发者账号、包名、签名和分发渠道。

本轮只整理计划，没有安装上述工具、修改SDK或构建App。

## 构建与发布方案

- Development：开发客户端；Preview：内部分发测试；Production：商店签名包，各自环境明确分离。
- Android：内测APK、商店AAB；Google Play轨道发布。其他Android商店按实际渠道补流程。
- iOS：开发/内测构建、TestFlight、App Store审核；TestFlight可用不等于正式上线。
- Expo Submit用于上传，不代替商店材料、审核或上线状态核验。
- 可选OTA仅发布与runtimeVersion兼容的JS/资源；原生依赖/配置改变要重新构建；保留上一可用构建/更新的回退方案。
- 准备商店名称/介绍/截图、隐私说明、支持地址、内容分级、数据使用声明和审核说明；按当前商店要求核验，不填未经确认的信息。

官方参考：[开发构建](https://docs.expo.dev/develop/development-builds/introduction/)、[Build](https://docs.expo.dev/build/introduction/)、[Submit](https://docs.expo.dev/deploy/submit-to-app-stores/)、[Maestro工作流](https://docs.expo.dev/eas/workflows/examples/e2e-tests/)、[Runtime更新兼容性](https://docs.expo.dev/eas-update/runtime-versions/)。
