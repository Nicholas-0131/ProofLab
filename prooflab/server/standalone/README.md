# ProofLab 独立服务器版

此包将网页、公式字体和解题接口部署到同一台服务器。运行时由服务器直接请求模型。无需从原托管站或 GitHub 加载页面资源。访问地址仍是 https://prooflab.nicholasshu.com/ 。只迁移这个子域名，个人主页不在包内。

## 准备

- 在阿里云选择一台有公网 IPv4 的 Linux 轻量应用服务器。可先用中国香港地域的 Ubuntu 24.04 LTS 试用一个月。中国内地节点须先按要求完成 ICP 备案。核对[地域与备案要求](https://help.aliyun.com/zh/icp-filing/basic-icp-service/user-guide/icp-filing-server-access-information-check)及[服务器选项](https://help.aliyun.com/zh/simple-application-server/user-guide/create-a-server/)。套餐、可选地域和费用以购买页为准。
- 服务器需有 [Docker Engine 和 Compose v2](https://docs.docker.com/engine/install/ubuntu/)，允许出站访问镜像仓库、证书机构和模型服务。入站网站只需 80、443 两个 TCP 端口。管理端口只向管理员开放。无需开放 8787 或数据库端口。
- 下方命令在服务器上执行。部署包不含模型密钥。请准备新密钥，避免在聊天、代码仓库或截图中粘贴。原站所用密钥曾在聊天中出现，迁移前请做好轮换安排。

## 预检与迁移

1. 在电脑上已有打包文件时，直接上传 ProofLab-Aliyun.tar.gz 到服务器。若从完整代码重新打包，请用 Node 24.12 或更新的 24.x 和 tar，在仓库根目录运行 `node prooflab/server/standalone/package.mjs`。
2. 在服务器上解包，首次不带密钥运行。

```sh
tar -xzf ProofLab-Aliyun.tar.gz
cd ProofLab
sudo bash start.sh
```

3. 看见“预检通过，AI 未开启”后，运行下列命令检查页面。此时旧站仍在工作。域名切换前，[Caddy 自动 HTTPS](https://caddyserver.com/docs/automatic-https) 可能因域名尚未指向本机而暂时无法签发证书。

```sh
sudo docker compose exec -T app node -e "fetch('http://127.0.0.1:8787/').then(r=>r.text()).then(s=>console.log(s.includes('prooflab/app.js')?'OK':'CHECK'))"
```

4. 保存原有 prooflab 解析记录的类型、记录值和 TTL。选择低峰时间，将阿里云 DNS 中主机记录 prooflab 的 CNAME 改成 A，记录值为新服务器的公网 IPv4。不要改根域名、www、邮箱或验证记录。同名 A 和 CNAME 有[冲突限制](https://help.aliyun.com/zh/dns/pubz-dns-record-conflict-rules)。若有额外 AAAA，核对其是否仍指向旧站。等解析生效后检查证书和网页。若证书仍未签发，查看 `sudo docker compose logs --tail 30 web`。
5. 新旧两站不共享计数。先停用原站对模型的访问并确认原站不再受理请求。建议在北京时间当天结束前停用原站，并于下一天零点后启用新站，以免同日累计超过 100 次。若迁移当天原站已有调用且无法核对已用量，请等到下一个北京时间零点再开启新站。原站用过的密钥要在提供方撤销。若其他服务共用该密钥，请先完成其他服务的轮换。
6. 在新服务器上执行 `sudo bash start.sh --enable`，按提示私下输入新密钥。启动脚本仅在该服务器的 /etc/prooflab/runtime.env 保存密钥，只允许管理员读取。Docker 管理员也能读取容器环境，勿分享完整容器配置。
7. 用内地手机流量和家用宽带分别访问 https://prooflab.nicholasshu.com/?lang=zh ，测试一条新题并切换中英日界面。接口状态 https://prooflab.nicholasshu.com/api/prooflab/status 应返回 enabled 为 true。状态只表明已配置密钥，需真实解答确认额度及网络。确认浏览器网络请求均走新域名。原个人主页仍由原服务提供，可直接收藏这个子域名。

## 运行与回退

- `sudo docker compose ps` 查看服务，`sudo bash start.sh --disable` 停用新站模型并清空本机密钥配置。停用后仍可浏览内置证明。
- 计数保存在 Docker 的 quota 数据卷。保留该卷和同一个项目名，更新时直接覆盖程序文件并运行 `sudo bash start.sh`。不要清空数据卷或在多台独立实例同时启用模型。北京时间零点重置每天 100 次的全站额度，每个地址每分钟最多 6 次。只信任本机容器网络里的 Caddy 转发来访地址。
- 如需回退，先停用新站模型，再将 prooflab 记录还原为保存的 CNAME。原托管服务及域名绑定需仍存在。若要重新启用原站模型，需同样处理密钥和当日额度，避免两站叠加。不要上传数据库、密钥文件或整个服务器目录。
