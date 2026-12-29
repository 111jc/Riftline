# 第三方组件及素材

- 程序对抗赛将 [QuickJS 和 quickjs-emscripten](third-party/quickjs.txt) 编入隔离的比赛线程，使用 [@noble/hashes](third-party/noble-hashes.txt) 生成策略及录像的 SHA-256 摘要。上述组件均保留随附 MIT 许可。常规单机版不依赖此线程。

- Three.js 和 Lucide 的原始授权文本见 third-party 文件夹，构建时也嵌入游戏页面。
- Microsoft WebView2 的运行库与许可、通知一同放在桌面版目录内。
- Poly Haven 环境图与材质使用 CC0，来源见 FIELD-CREDITS.md 和游戏页面末尾的署名。
- 游戏美术记录见 assets/ART.md。本项目许可仅适用于权利人有权授权的部分。
- 枪械使用的模型、作者与许可逐一列在 [WEAPON-CREDITS.md](WEAPON-CREDITS.md)。其中 RetroFleshed 原许可见 [third-party/retrofleshed.txt](third-party/retrofleshed.txt)。仅在本游戏中嵌入编译后的衍生外观，禁止将原包或轻微改动的资产单独再发布。其他第三方模型遵循其 CC0 或 CC BY 条款，改编时请保留适用的署名、改动说明与许可链接。
- 游戏使用 Three.js 附带的 fflate 解压模型数据，MIT 许可全文见 WEAPON-CREDITS.md。开发用房间服务端依赖 ws，许可见 [third-party/ws.txt](third-party/ws.txt)。游戏本体运行不需要 ws。

## 人体数据与音效

- MakeHuman Community 的 [hm08 基础网格](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj)、形态目标及 [默认骨架](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/rigs/default.mhskel) 属于 [CC0 核心资产](https://static.makehumancommunity.org/about/license.html)。原作者包括 Data Collection AB、Joel Palmius、Jonas Hauquier 和 Manuel Bastioni。衍生内容含头颈及手部网格、手指蒙皮权重、角色形态和重定向的关节。未引入 MakeHuman 程序代码。
- 本项目的命中音效由 Sound 生成的沙袋撞击、陶瓷板破裂与机械闭锁拟音分层剪辑而成。

新增独立命中音库使用 Sound 原创软撞击、玻璃碎裂、护甲敲击素材与游戏内合成音。两张新地图、城市车辆和标记由本作独立搭建，地图选择图来自本作渲染。未嵌入其他商业游戏的地图、模型或音效。
