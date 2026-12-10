# 号角赛事 App

目标见[PROJECT.md](PROJECT.md)，下一项见[PLAN.md](PLAN.md)。

```sh
npm install
npm start
```

默认同时启动真实BFF与Expo Go，自动注入LAN地址并清缓存；首次缺少协议文件会从公开首页准备到忽略的`work/upstream/app.js`。手机与电脑同网，扫码打开。

- BFF默认3001，Expo默认8081；占用时先在旧终端Ctrl+C。退出会清理本次子进程。
- 多网卡可设`REACT_NATIVE_PACKAGER_HOSTNAME=电脑LAN地址 npm start`。可用`PORT`/`EXPO_PORT`指定不同端口，手机不能连localhost。
- 仅`npm run start:sample`使用合成演示。独立BFF及路由见[server/README.md](server/README.md)。

检查：`npm run typecheck`、`npm run lint`、`npm test`；依赖变动时`npm run check:deps`，资源验证`npx expo export --platform all`。

手机验证：确认真实来源→与原站同日期/筛选比较→目录搜索/分页→详情关联/返回→防剧透→无数据及断网错误。反馈系统、Expo Go版本、页面和操作；真实覆盖和已知缺口见PLAN。
