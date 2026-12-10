# 号角 API 接入验证记录

日期：2026-12-10。仅少量只读验证，不含批量抓取，不使用用户Cookie或登录Token。

## 结论

已经实际拿到战队、选手、赛事、比赛四个详情的数据。四个样例均为HTTP 200，业务code 200。先前不含公共协议头的请求返回403；补齐公开网页请求封装使用的公共头后成功。

这证明四个样例在本次环境可匿名读取；不证明所有接口开放、不保证长期稳定、也不构成生产数据使用授权。

## 协议差异

网页公共请求头包括 x-hj-timestamp、x-hj-nonce、x-hj-os、x-hj-sign、x-hj-version。登录Authorization为另一层机制，本次未用。

响应分为两类：application/json可直接解析；text/plain由网页按其公开响应解码逻辑转换为JSON。探测脚本按Content-Type分流，解析后检查业务code，不能只检查HTTP状态。

探测脚本从提供的公开bundle提取协议常量，不在项目中硬编码常量，不接收用户Token，不支持任意接口或写操作。网页实现变化时明确失败，不猜新算法或进行重试探测。

## 样例与覆盖

| 文件 | 参数 | 响应 |
| --- | --- | --- |
| api-samples/team.json | team_id | 战队名称、地区、组织、介绍、状态、资源路径 |
| api-samples/player.json | player_id | 人员基本资料、国籍、职业身份、队伍等 |
| api-samples/tournament.json | tournament_id | 赛事资料、规则、阶段相关信息、地图池、参赛队伍 |
| api-samples/match.json | match_id | match、additional、game、radar_config、team_power |

api-samples/summary.json记录本次方法、URL、状态、内容类型和顶层字段。样例只用于定义契约和调试；不是完整赛季数据，也不能当作持续更新的真实数据源。

## 重现

需要Python 3、openssl和网络访问。先在项目根目录保存本次检查的公开bundle，再运行只读探测脚本：

```sh
mkdir -p work/api-check
curl -fsSL 'https://web.haojiao.cc/releases/20261210092839-2b2d534/js/app.a887d5d1dbbb5f8ff80c.js' -o work/api-check/app.js
python3 tools/probe_haojiao_api.py --bundle work/api-check/app.js --out work/api-results
```

该版本URL可能过期；过期时从公开首页核对当前实际script地址，不猜测路径。脚本用系统默认代理配置；本次运行环境代理不可用，测试时针对API主机使用NO_PROXY，未修改系统设置。

## 推荐实施方案

Expo → 自有BFF → 上游数据接口。

1. BFF适配公共请求协议与响应格式，并将第三方字段映射为项目领域类型。
2. 凭据和协议适配留在服务端；客户端只使用自有API。
3. 比赛、战队、选手、赛事详情先做四个adapter；以本次样例做schema与空值测试。
4. 下一批先验证比赛列表/日历、赛事目录、战队/选手目录，再验证比赛回合和统计；从公开前端调用点或成功请求样例确认参数，单页小样本测试。
5. 记录响应更新时间、字段缺失、上游错误与缓存状态；请求失败不自动返回伪造比赛数据。
6. 上线前明确数据使用条件与服务限制；不承诺未经验证的刷新频率和覆盖率。

## 尚未验证

- 列表POST的完整参数、分页、排序、过滤枚举。
- 统计、地图、回合、前瞻数据的字段与公式。
- 访问频率限制、稳定性、时钟偏差容忍度、各区域网络可用性。
- 素材资源的正式访问规则及生产使用条件。
- 响应深层字段的完整业务语义，尤其数值状态枚举和空值含义。

请勿将本次成功误写为“所有API已打通”。本文件更新了PROJECT.md中最初403记录的结论。
