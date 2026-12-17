# 阿里云香港函数

GitHub Pages 上的 ProofLab 通过 HTTPS 请求函数计算 3.0 的自定义域名。函数使用 Node.js 20 内置运行时，处理程序为 `index.handler`，超时 150 秒。启用强制 HTTPS，关闭默认公网地址。HTTP 触发器接收 GET、POST 和 OPTIONS。

## 打包和部署

在仓库根目录执行以下命令。打包脚本使用 Windows 自带的 `tar.exe`，其他系统需要 `zip`。

```sh
node --test prooflab/server/aliyun/*.test.*
node prooflab/server/aliyun/package.mjs
```

脚本在新建的临时目录中生成 ZIP 并输出路径。压缩包根目录只含 `index.js`、`provider.mjs` 和 `oss-quota.mjs`。在函数控制台上传 ZIP，保留现有环境变量和执行角色。发布后从正式网页检查 `/api/prooflab/status`，确认 `enabled` 为 `true`，再提交一道测试题。

## 环境和配额

- 在函数环境变量中设置 `DEEPSEEK_API_KEY` 和香港私有存储桶名称 `PROOFLAB_QUOTA_BUCKET`。仅授予函数执行角色对该桶 `prooflab-quota/*` 的 `oss:GetObject`、`oss:PutObject` 权限。计数文件按三天生命周期清理。
- 每天北京时间零点重置全站 100 次额度。同一 IP 在滚动 60 秒内最多 6 次。调用前预留额度，重试和各小问分别计数。存储异常时停止调用模型。
- 迁移当日可用 `PROOFLAB_PREVIOUS_USAGE` 按 `YYYY-MM-DD=次数` 计入旧站当日已用量。所有实例使用相同值，次日自动失效。平时无需配置。
- 浏览器跨域响应头由网关统一写入。函数独立检查网页来源和 `X-ProofLab-Client` 请求头。更换域名时同步检查 `index.js`、客户端及网关配置，确保预检成功且响应只有一个允许来源的头。

## 证书续期

当前 HTTPS 证书需要手动续期。到期前用 ACME 客户端完成域名验证，在函数计算自定义域名中替换证书链和对应私钥。核对线上证书的到期日以及 HTTP 跳转，再从正式网页验证解题。不要将密钥、证书或验证文件提交到仓库或部署包。
