# 环境与验证状态（2026-12-10）

## 当前有效约定

当前版本为演示MVP。部署、上线、生产环境、签名/商店发布及运维验证均不在范围内，不列为依赖或阻塞。样例演示可验收，真实接入单列为研发项。

用户自行使用Expo Go验证。已移除expo-dev-client、本地原生构建脚本及本轮新增eas.json；npm start明确使用--go。SDK保持58，不做降级或重建。Xcode/Android SDK/模拟器验证已取消，不再列为阻塞。

UI采用Material Design 3 / React Native Paper模板方案，已安装React Native Paper 5.15.5并实现赛程/比赛样板页。原站视觉截图、样式测量和像素一致性要求已取消。

## 工程检查

Node 24.22.1、npm 11.19.1，Expo 58.1.2 / React Native 0.88.2。本轮移除开发客户端并切换Expo Go后，typecheck、lint、联网expo install --check和三端资源导出均再次通过。手机Expo Go扫码结果待用户反馈，不能以静态检查或导出替代。

上一轮typecheck、lint、联网依赖检查、配置解析和三端资源导出通过。npm曾报告3项moderate间接依赖漏洞；不执行会破坏SDK兼容性的强制修复。

## 验证状态与研发缺口

Expo Go核心流程验收属于MVP收尾；真实接口、未知深度子页和真实素材属于后续接入研发缺口，不要求全部完成后才能演示。

| 项目 | 状态/处理 |
| --- | --- |
| Expo Go手机验证 | 用户使用支持SDK 58版本扫码，反馈启动和功能结果 |
| 列表、日历、深度数据 | 四个详情有成功样例，其余参数、字段、分页、状态按模块核验 |
| 未见内容的子页 | 从正常页面、授权文档或脱敏成功请求核验；不凭名称臆造 |
| BFF | 已有本地样例赛程/详情与四录制响应端点；真实协议/解码adapter未实现。Expo Go默认离线样例，不依赖BFF |
| 实体资源 | 图片路径和使用条件待核验；可用明确占位先开发 |

浏览器工具此前出现内置页面读取超时与原生捕获-3811；这只影响仍需网页观察的未知功能，不阻塞模板UI。reference/pages中的HTTP元数据是公开HTML外壳记录，不是功能截图或完整数据快照。

官方[Expo Go下载页](https://expo.dev/go)列有SDK 58；用户实际安装版本仍以手机为准。React Native Paper是[支持Android/iOS的Material Design组件库](https://github.com/callstack/react-native-paper)，具体依赖兼容性在引入时验证。

## 本次菜单/赛程/比赛交付验证

- React Native Paper 5.15.5、TanStack Query、Zod、Expo兼容图标/字体已安装并锁定。
- `npm run typecheck`、`npm run lint`、`npx expo install --check`通过。
- `npm test`：11项通过，含本地HTTP BFF、参数错误、来源标记、真实模式不回退、时区、分页、比分、null统计与前瞻范围。
- `npx expo export --platform all`：iOS/Android/Web全部完成，含字体资源。
- 未进行本轮手机/浏览器视觉运行验收；用户通过Expo Go确认实际渲染、触控与导航，不能把打包成功当作手机通过。
- 默认样例模式无需BFF。真实上游adapter尚未实现，详见server/README.md。


## 赛事／战队／选手迭代

未新增原生依赖，复用现有Material Design 3与Expo Go栈。类型检查与lint通过；18项数据/HTTP测试通过，覆盖实体关联、身份稳定、历史区间和目录筛选分页；本轮iOS/Android/Web资源导出全部完成。手机显示与返回交互仍待用户Expo Go确认，不称已完成设备验收。

## 范围收敛

独立转会/地图/特工/全局统计模块已取消，四菜单入口保留赛程/赛事/战队/选手。此变更不删除比赛和档案内统计、地图/特工引用；当前仍为样例数据，演示收尾与真实接入研发项见PLAN.md。

## 演示MVP收尾验证（2026-12-10）

- typecheck、lint通过；npm test共23项通过，新增客户端失败/恢复、取消/超时、比赛ID匹配、空数据契约与关联目标覆盖。
- 测试首轮因沙箱限制本机IPC而EPERM，经允许运行本机测试后通过。
- iOS/Android/Web资源导出通过，输出为/tmp/haojiao-mvp-export；仅本地资源检查，不涉及部署或生产验收。
- 未运行手机或浏览器视觉验收；触控、安全区、返回、前后台仍待用户Expo Go反馈，步骤见README.md。

## 四详情录制适配验证（2026-12-10）

- typecheck、lint、32项测试通过；新测试覆盖四份录制转换、异常包络/嵌套漂移、空值/日期精度、person/career ID、BP map/game ID、未知枚举保留、关联可达性、BFF→客户端链路与502错误不回退。
- iOS/Android/Web资源导出通过，目录/tmp/haojiao-recorded-export；未新增依赖。
- 新增录制预览需用户配置本机BFF地址并使用Expo Go验证。未发起上游请求，未验证手机/浏览器渲染，不涉及部署或上线。
