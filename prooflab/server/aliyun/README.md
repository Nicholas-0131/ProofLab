# 阿里云香港函数

GitHub Pages 上的 ProofLab 通过 HTTPS 请求函数计算 3.0 的自定义域名。函数使用 Node.js 20 内置运行时，处理程序为 `index.handler`，超时 150 秒。启用强制 HTTPS，关闭默认公网地址。HTTP 触发器接收 GET、POST 和 OPTIONS。

## 打包和部署

在仓库根目录执行以下命令。打包脚本使用 Windows 自带的 `tar.exe`，其他系统需要 `zip`。

```sh
node --test prooflab/server/aliyun/*.test.*
node prooflab/server/aliyun/package.mjs
```

脚本在新建的临时目录中生成 ZIP 并输出路径。压缩包根目录包含函数入口、模型调用、计数、账号存储与发信模块。普通构建不包含账号密钥。如需保留邀请登录和已有云端项目，请按下文「邀请试用版」使用原配置打包，再发布。在函数控制台上传 ZIP，保留现有环境变量和执行角色。发布后从正式网页检查 `/api/prooflab/status`，确认 `enabled` 为 `true`，再提交一道测试题。

## 环境和配额

- 在函数环境变量中设置 `DEEPSEEK_API_KEY` 和香港私有存储桶名称 `PROOFLAB_QUOTA_BUCKET`。仅授予函数执行角色对该桶 `prooflab-quota/*` 的 `oss:GetObject`、`oss:PutObject` 权限。计数文件按三天生命周期清理。
- 每天北京时间零点重置全站 100 次额度。访客同一 IP 或已登录的同一账号在滚动 60 秒内最多 6 次。调用前预留额度，重试和各小问分别计数。存储异常时停止调用模型。
- 迁移当日可用 `PROOFLAB_PREVIOUS_USAGE` 按 `YYYY-MM-DD=次数` 计入旧站当日已用量。所有实例使用相同值，次日自动失效。平时无需配置。
- 浏览器跨域响应头由网关统一写入。函数独立检查网页来源和 `X-ProofLab-Client` 请求头。更换域名时同步检查 `index.js`、客户端及网关配置，确保预检成功且响应只有一个允许来源的头。

## 证书续期

当前 HTTPS 证书需要手动续期。到期前用 ACME 客户端完成域名验证，在函数计算自定义域名中替换证书链和对应私钥。核对线上证书的到期日以及 HTTP 跳转，再从正式网页验证解题。不要将密钥、证书或验证文件提交到仓库或部署包。

## 邀请试用版

使用 [邀请指南](../../../INVITATIONS.md) 验证登录与云端保存。普通构建不含私有配置，账户不可用。部署邀请版时，在仓库外创建仅管理员可读的配置文件，包含以下三项。

- `admin` 为归一化管理员邮箱（去除首尾空白并小写）的 SHA-256 十六进制摘要。
- `key` 为 32 字节随机值，以 64 位十六进制编码。它加密账户和证明数据，必须跨部署保持并做好独立备份。
- `sender` 为 DirectMail 杭州区已通过验证的触发发信地址。配置发信域名时只添加独立子域的 DNS 记录。

将环境变量 `PROOFLAB_PRIVATE_CONFIG` 指向配置文件的绝对路径后执行打包命令。包含 private.json 的 ZIP 只能部署到自有私有函数，切勿推送 GitHub、上传公开存储或转发。保留已有模型和计数配置，留存可回滚的函数版本。

为函数执行角色增加 dm:SingleSendMail、同一私有 Bucket 的 prooflab-accounts/* 下 GetObject、PutObject 和 DeleteObject，保持旧的 prooflab-quota/* 权限和过期规则不变。账号目录不能应用计数目录的短期清除策略。每个项目上限 512 KiB，每人最多 100 份手动副本。小规模试用使用加密快照加 OSS AppendObject 的位置条件实现并发控制，扩大用户规模前评估独立数据库、清理和恢复策略。

登录只允许正式 ProofLab 来源，启用精确来源和携带凭证的跨域请求。验证预检和正式 POST 均只有一份匹配的允许来源响应头，登录 Cookie 须为 Secure、HttpOnly、SameSite=Strict。若网关不代管 CORS，可设置 PROOFLAB_FUNCTION_CORS=1，改为由函数返回，避免两处同时生成。

发布前先用测试邮箱验证一次登录，再测试邀请、跨账号隔离、退出和读取用量。验证码为 6 位，5 分钟、5 次尝试，同邮箱两次申请至少间隔 60 秒，每小时至多 6 封，每个邀请最多 6 封，站点每日最多 100 封。邮件与模型分开计数。验证会绑定原浏览器，用户打开新设备需在该设备重新申请。
