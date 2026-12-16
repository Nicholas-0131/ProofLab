# ProofLab 在线后台

[从个人主页打开证明工坊](https://prooflab.nicholasshu.com/?lang=zh)。访客输入命题即可生成证明，无需运行这里的代码。

## 源码与运行方式

- 网页入口为仓库根目录下的 [index.html](../../../index.html)、[前端脚本](../../) 和数学公式资源。
- 线上 Worker 处理证明和追问，并提供独立托管的网页。它与本机调试服务共用 [DeepSeek 请求与响应处理](../provider.mjs)。浏览器从不接收 DeepSeek 密钥。
- [访问额度](worker/quota.js)由数据库在发出请求前统一扣减。全站每天最多 100 次，北京时间零点重置，同一地址每分钟最多 6 次。取消和失败的请求也会占用已预留的额度。数据库只记录时间、日期和地址的当日摘要。
- GitHub Pages 可选用仓库根目录发布静态页面。线上后台独立部署，前端更新不会自动更换后台或重置额度。

## 本地检查

在仓库根目录使用 Node.js 24 运行以下命令。无需安装项目依赖、提供密钥或调用付费模型。

```sh
node prooflab/validate.mjs
node prooflab/ai-result-test.cjs
node --test prooflab/server/deepseek-test.mjs
npm --prefix prooflab/server/hosted test
```

最后一条命令从仓库中的网页资源构建 Worker，用内存数据库和模拟服务检查限额、跨站请求和返回格式。浏览器测试另见[项目说明](../../../README.md)。

## 部署维护

构建命令为 `npm --prefix prooflab/server/hosted run build`。产物位于本目录的 `dist/`，入口为 `server/index.js`。使用托管平台的项目清单时，构建环境变量 `PROOFLAB_SITE_ID` 可填入目标项目标识。本地测试可省略。

托管环境需绑定名为 `DB` 的 D1 数据库，按顺序应用 [drizzle](drizzle/) 中尚未执行的 SQL 迁移，并将 `DEEPSEEK_API_KEY` 配置为服务端密钥。密钥仅供运行时读取，不写入源码、前端或构建产物。更换域名时，需同步核对 [前端服务地址](../../ai-client.js) 和 [后台允许访问的来源](worker/index.js)。
