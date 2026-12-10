# 本地BFF

`npm start`管理BFF+Expo；独立`npm run bff`默认live，HOST=127.0.0.1、PORT=3001。手机联调设置`BFF_HOST=0.0.0.0`，Expo设置`EXPO_PUBLIC_DATA_MODE=bff`及`EXPO_PUBLIC_BFF_URL=http://电脑LAN:端口`。

| GET路由 | live行为 |
| --- | --- |
| /health | 配置/最近上游成功时间；不代表已验证所有接口 |
| /v1/schedule | date、anchorDate、region、level、status、page、pageSize；周列表，date限定当天 |
| /v1/live/catalog/:kind | tournament/team/player；search、page、pageSize |
| /v1/live/details/:kind/:id | 上述三类及match；真实核心DTO |

其他未接通live路由503。显式sample保留旧样例路由和录制诊断；hybrid是旧样例列表+独立真实入口，**主页面真实体验使用live**。录制路由为/v1/recordings、/v1/adapted/:kind/:id、/v1/recorded/:kind。

协议准备/接口证据见[API_ACCESS.md](../API_ACCESS.md)。输入错误400、上游业务/解码/schema失败502、未配置503、超时504；不回退。当前无服务端缓存/自动轮询。
