# haojiao

空白 Expo + React Native + TypeScript 项目，使用 Expo Router。首页为纯白页面，无业务功能、模拟数据或真实 API 请求。

## 本地启动

建议使用 Node.js 24 LTS 和 npm。首次拉取后安装锁定的依赖：

```sh
npm ci
npm start
```

使用支持 Expo SDK 58 的 Expo Go 扫描终端二维码，手机和电脑需在同一网络。也可选择：

```sh
npm run web      # 浏览器预览
npm run ios      # iOS 模拟器，需要完整 Xcode 和已安装的模拟器
npm run android  # Android 模拟器或设备，需要 Android SDK / adb
```

空白白屏是当前预期效果。入口为 `app/index.tsx`，路由布局为 `app/_layout.tsx`。

## 检查

```sh
npm run typecheck
npm run lint
npx expo install --check
npx expo export --platform all
```

导出产物位于被 git 忽略的 `dist/`。导出成功仅验证打包，不代表 iOS / Android 真机验收。

项目需求与实际进度见 `PROJECT.md`，开发约定见 `AGENTS.md`。
