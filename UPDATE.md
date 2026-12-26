# GitHub 发布与自动更新

## 启用前

正式包的桌面版默认从 111jc/Riftline 检查更新。清空桌面版目录的 GitHub.txt 可关闭联网更新。确认开源项目地址后，维护者在这个文件中写入一行可信的仓库标识，例如 `your-account/your-project`。无需输入私钥、密码或令牌。只应填写自己控制或明确信任的公开仓库，因为该仓库可以向桌面版提供可执行的网页游戏内容。不要使用陌生人指定的地址。

## 发布新版本

1. 在 package.json 的 version 设置新版本，例如 `2.1.1`。执行 `npm ci` 或 `npm install` 后运行 `npm run build`。构建器将版本写进游戏文件顶部的 riftline-version 元数据。
2. 将生成的 断层行动.html 复制为 `Riftline.html`。也可运行 `npm run release-asset` 一次完成构建与复制。
3. 在上述公开仓库创建正式 GitHub Release，标签为同一版本，例如 `v2.1.1`。附上文件名严格为 `Riftline.html` 的构建产物，并设为最新正式发行。
4. 如果还需要更新 Windows 启动程序、运行库或配置，将完整 Windows 压缩包作为另一份附件发布，并告知用户手动解压替换。自动更新不会覆盖 exe、DLL 或个人设置。

## 工作方式

Windows 桌面版在启动时通过 [GitHub Releases API](https://docs.github.com/en/rest/releases/releases#get-the-latest-release) 查询最新正式版。也可以在大厅底栏点击「检查更新」。只会选择高于本地版本的三段式正式版本，不安装草稿和预发布。更新下载限制为 160 MiB，使用 HTTPS 与指定 GitHub 主机。下载临时文件后，比较标签、文件内版本、长度与 GitHub [Release Asset](https://docs.github.com/en/rest/releases/assets) 中提供的 SHA-256 摘要，再原子替换游戏 HTML。该摘要用于完整性检查，不能替代对发布仓库和维护者的信任。

未联网、仓库为空、内容损坏或文件写入失败时保留本地版本。替换成功后原 HTML 备份为同目录下的 断层行动.html.bak。若新版本无法启动，可退出游戏，保留新文件的副本后将备份恢复为 断层行动.html。网页版没有本地文件替换权限，不会自动更新。以前的旧启动器要先换为此次发布的 2.0 版。

## 联机扩展

当前可玩模式全部为本地模拟。src/session.js 声明协议 2 的输入包、顺序号、世界快照和消息订阅接口，提供内存双端与 WebSocket 适配器。每个 Mission 都有一个 Session。离线运行时默认没有外连，只有绑定传输通道后才组装数据包。

接入服务器时，由宿主对已连接的 WebSocket 调用 `game.session.connect(socketTransport(socket), peerId, false)`，通过 `game.session.listen(fn)` 消费校验后的消息。权威端可以选用第三个参数 true 发布快照。模型的位置和朝向、队伍、比分、枪械、关卡版本号及载具状态已进入快照。输入采用键位掩码、触发沿和鼠标增量。网络传入数据不会直接写入当前战局。身份认证、服务端权威判定、房间、匹配、破坏增量同步、插值和断线重连仍属于后续开发。运行 `node tests/session.mjs` 验证本地双端收发、去重与背压处理。

