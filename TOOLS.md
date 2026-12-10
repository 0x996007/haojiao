# 工具与执行方案

## 当前开发路线

- Expo Router + TypeScript，版本保持lockfile，不重建项目。
- 默认Expo Go，用户扫码验证；代理执行类型、lint、SDK依赖、资源导出及业务测试。
- UI默认Material Design 3 / React Native Paper模板方案。组件库安装时核验当前版本、peer依赖与Expo Go兼容性；已安装React Native Paper 5.15.5，联网SDK兼容检查通过；手机Expo Go结果待用户反馈。
- 查询缓存、runtime schema、图表库按模块引入；仅用Expo Go支持的原生能力或纯JS实现。无需原站视觉测量，也不引入网页UI库代替原生组件。
- 浏览器仅补验未知字段、筛选和跳转；截图故障不阻塞已知页面开发。
- Python3/openssl与现有probe用于小样本只读验证；不得猜参数、绕过访问限制或导出凭据。

## 不再作为开发要求

不检查/安装Xcode、Android SDK、模拟器；不要求Development Build、Maestro、原站像素差分或全站截图冻结。Expo专用skill可选，不是依赖。

## 当前环境

Node 24.22.1、npm 11.19.1、Expo 58.1.2、RN 0.88.2；EAS CLI 28.2.0和项目关联已有，但开发阶段不依赖EAS。用户须使用支持SDK 58的Expo Go，尚未取得手机验证反馈。

## 演示MVP工具边界

当前只需Expo Go、本地开发工具与可选本地BFF。不检查部署、上线或生产环境，不安排EAS构建、签名证书、商店账号、TestFlight、生产监控与回滚；已有EAS关联保留，不作为验收依赖。

官方依据：[Expo Go下载与SDK选择](https://expo.dev/go)、[React Native Paper组件库](https://github.com/callstack/react-native-paper)。

## 当前范围

仅开发赛程、赛事、战队、选手及关联比赛详情。取消独立转会/地图/特工/全局统计的工具与采集任务；不影响保留页面内部的数据表、地图与特工引用。优先完成Expo Go核心路径验收与阻断缺陷修复；真实接入的字段映射和录制响应转换测试单列为研发项，不作为样例演示完成门槛，详见PLAN.md。
