# ProofLab · 证明工坊 · 証明工房

[进入 ProofLab](https://prooflab.nicholasshu.com/?lang=zh) · [English](https://prooflab.nicholasshu.com/?lang=en) · [日本語](https://prooflab.nicholasshu.com/?lang=ja) · [Nicholas Shu](https://nicholasshu.com/#homepage)

ProofLab 是一个独立的数学证明工作台。输入命题，阅读推理图，选择某一步查看理由或追问，也可以进入练习模式自己构造证明。遇到错误命题时，工作台会尽量给出反例、修正条件和证明。多问题可在完整解答与各小问之间切换。

## 第一次使用

- 点「练习」会在首次进入时打开四步教程。点「用这道题练习」可在画布上自己试一遍。选中目标后可逐级查看提示，手机上先点底部的「节点详情」。随时可通过「练习教程」重看。
- 在画布上点「导出」→「导出逻辑链图片（PNG）」，可以保存整个证明图，包括屏幕外的节点和连线。折叠了前提时可选择在图片中展开。
- 反例解答末尾的链接会打开修正命题的证明图。只有反例时，链接会打开反例的推理过程。文字解答按原文顺序整理成节点，仍需自行检查推理。
- 若检测到反例被撤回、修正前后命题相同等冲突，网页会按原题自动复核一次。复核会计入每日额度。复核后仍矛盾或复核失败时显示「暂未判定」，不会将矛盾答案加入证明库或带入后续小问。检查只能识别部分冲突，无法验证任意数学证明。

## 运行

使用 Node.js 24.12 或更高的 24.x 版本，在仓库根目录执行 `npm start`，打开 [本机页面](http://127.0.0.1:4173/?lang=zh)。运行应用无需安装 npm 依赖。Windows 也可以双击 `ProofLab.cmd` 使用独立窗口。

- 未配置密钥时可以使用内置题目、部分自动推导、图形编辑和文件导入导出。本机 AI 调试可在启动前配置环境变量 `DEEPSEEK_API_KEY`。Windows 可选用 `ProofLab-Key.cmd` 加密保存在当前用户账户下。本机调用使用自己的模型额度。
- 在线模式会发送题面、补充条件、语言和证明偏好。不要在题面粘贴个人信息或凭据。AI 回答需要核对推理和定理的适用条件。
- 证明库按浏览器和来源保存。换域名或端口前可从原页面导出 JSON，再在新页面导入。

## 导航与部署

入口是 [index.html](index.html)。资源使用相对路径，可在域名根目录和项目子目录运行。旧入口 [prooflab.html](prooflab.html) 保留语言参数和项目地址。点击左上角姓名返回个人主页，数学宇宙、研究子菜单、笔记等导航均指向 nicholasshu.com 并传递当前语言。证明工坊入口保留在本项目。

- [前端](prooflab/) 包含解题、三语文案、证明图、练习和浏览器测试。[数学排版资源](universe/vendor/) 随仓库提供，保留 [KaTeX 许可证](universe/vendor/katex-LICENSE.txt)。
- GitHub Pages 上的 ProofLab 使用[阿里云香港函数计算](prooflab/server/aliyun/README.md)，接口地址为 `https://api.prooflab.nicholasshu.com/api/prooflab/`。在线服务在调用模型前预留配额，全站每天最多 100 次请求，北京时间零点重置。每个地址每分钟最多 6 次。每小问、追问和重试分别计数。
- 本机开发服务、[打包后的 Worker](prooflab/server/hosted/README.md) 和[独立服务器](prooflab/server/standalone/README.md) 仍使用各自的同源接口。迁移时请核对[客户端](prooflab/ai-client.js)和后端允许的网站来源，停用旧服务的模型调用，避免多套计数并行。不要把密钥放进网页、提交记录或构建产物。
- 部署网页时只提供浏览器资源。使用 `npm run build` 构建包含静态资源的 Worker。发布到 GitHub Pages 时请仅发布网页资源，并保留目录结构。项目不包含主站的域名绑定文件。

## 验证

运行 `npm test` 检查公式、图、拆题、三语、AI 回复处理和配额。浏览器测试需要 Playwright 和 Chromium，可通过 `CHROME` 指定浏览器可执行文件。运行 `npm run test:browser` 会启动临时本机服务，验证桌面及手机导航、离线编辑和模拟在线解答。测试不调用付费模型。
