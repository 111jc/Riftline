# Riftline 4.0.0 开发说明

当前工作区包含 [V4 干员整合](V4.md)。直接构建游戏使用 `assets/v4` 中的预处理数据。重新减面、验证合并模型时需要另行安装 `tools/v4` 的依赖。

## 3.2.2 近景设备

- `src/fleet-aerial.js` 负责哨戒机蜂、侦察无人机和急救信标的近景渲染。高清及以上画质按观察距离和视场角切换模型，低档沿用原模型。飞行、射击、治疗和技能冷却仍由原模拟逻辑决定。
- `src/prop-surface.js` 为手雷和遥控炸药增加近景装饰。装饰与主体使用独立的可见性开关，不注册到地图碰撞集合。
- `npm test` 包含 `node tests/fleet-aircraft.mjs` 和 `node tests/prop-surface.mjs`，分别检查设备细节切换、技能结果、共享几何体，以及投掷物在各张地图上的碰撞和轨迹。
- `node tests/prop-render.mjs` 在隔离的无头 Edge 中渲染五种设备，检查低档切换到最高档再回到低档时，主体位置与画面保持一致。

## 3.2 输入与步态

- `keybindings.js` 保留稳定的逻辑动作编号，`input.js` 在本地把物理输入映射到逻辑动作。旧的 KeyC 仍表示下蹲，默认由左 Ctrl 输入。设置编辑器和 HUD 共享同一套键名。单机、联机分别保存。
- `op-gait.js` 根据实际移动距离与本地前后、横向分量决定步相，在换向、低速、转身与远景跳帧时保持落脚。导航和受击体积保持原值。
- `node tests/gait-motion.mjs` 和 `node tests/keybindings.mjs` 检查步态与按键交换。`node tests/keybindings-app.mjs` 验证本地和服务端入口。生成测试网页后，`node tests/bindings-scene.mjs` 检查设置、冲突交换、存档与实际动作。

## 构建与交付

源码使用 Node.js 25、npm、ES 模块和 esbuild。先在源码目录依次执行 `npm ci` 和 `npm ci --prefix tools/v4`。下面的命令相互独立，Windows 打包前应先构建网页。

| 命令 | 产物或用途 |
| --- | --- |
| `npm run build` | 生成单文件断层行动.html，运行时无需服务器 |
| `npm run release-asset` | 额外生成供更新通道使用的 Riftline.html |
| `./tools/package-windows.ps1 -Dist` | 编译桌面启动器，写入 dist 目录下的 Windows 包、单文件和 SHA-256 摘要 |
| `python tools/source-package.py` | 生成独立源码交付包，包含 V4 合并对照模型，排除原始素材包、下载缓存、录像与用户数据 |
| `npm run preview:feedback` | 构建独立的音效与命中反馈试验场 |
| `npm run maps:build` | 按地图布局重建服务端碰撞快照 |
| `npm run arena` | 启动独立的同机多人测试房，见 [联机说明](MULTIPLAYER.md) |

打包脚本使用 Windows x64 的 .NET Framework 编译器，桌面启动器基于 WinForms 和 WebView2。桌面目录含微软 WebView2 SDK 运行库、许可和通知。播放器只需要解压，开发依赖不进入离线游戏。部署与更新详见 [UPDATE.md](UPDATE.md)。

## 架构

```text
main.js  ── Controls ── advanceFrame ── Mission.simulate ── presentFrame ── Screen / HUD
                              │             │                  ↑
                武器数据 / 机动 / 碰撞 / 团队规则             │
                              │                                │
server/host.mjs ──────── Arena / ArenaPlayer ── 快照 ── Session / ArenaView
```

- **时序和输入**　`input.js` 区分按住、单次按下与鼠标增量。离线 `frame-runner.js` 将迟到的帧切为不超过 22 毫秒的模拟步，每帧最多三步。边沿事件仅处理一次，最终姿态、场景破坏网格和粒子只提交一次。联机房间独立使用固定步长，画面不会决定服务器时间。
- **战斗**　`gun-data.js`、`arsenal*.js` 和 `attachments.js` 管理 164 个稳定枪位、射击参数和配件。距离衰减与爆炸公式由 `combat-rules.js` 提供。`ballistics.js` 使用回收池和扫掠线段，`recoil.js` 管理连续后坐力。`melee*.js` 与 `close-combat.js` 保留独立的动作和接触判定。
- **角色**　`op-glove.js` 按手指骨架与蒙皮权重生成持握姿势，`op-hands.js`、`op-arms.js` 和 `melee-hands.js` 处理手部姿态混合及前臂定位。`op-actor.js` 让换装、站蹲和探身跟随身体骨架。`operator-skill-data.js` 是技能说明与数值表，`operator-skills.js` 负责持续效果和存档。
- **模式**　`team-rules.js` 与 AI 和画面无关，单机及服务端共享计分、区域控制、时间上限和胜负。新增团队玩法时先为规则写测试，再挂接 `Director` 和 `Arena`。原有剧情、感染、难度与室内导航分别位于 `campaign.js`、`outbreak.js`、`director.js` 和 `navigation.js`。
- **地图**　以 `field-layout.js` 的坐标、阵营出生点和目标为准。碰撞使用分格索引、分层轮廓和共享扫描网格，`field-damage.js`、`field-cuts.js` 与 `field-cut-mesh.js` 处理洞口、承重和局部重绘。美术细节使用单独随机序列和已有破坏物的归属关系。新贴图和装饰不应随画质改变碰撞编号。改动碰撞后需重建服务端数据，并核对 `legacy-round.js` 迁移关系。
- **渲染**　`renderer.js` 管理画质、帧率、阴影与环境探针，`film.js` 处理环境遮蔽、体积光和色调映射。`smoke-volume.js` 在高画质的环境光和阴影之后合成烟雾，低画质按深度测试烟团入口。`smoke.js` 提供传感判定，在相机绘制期间暂时遮住受阻角色，结束后恢复。射击碰撞始终保留。
- **数据**　`data.js` 校验本地档案，`checkpoint.js` 保存单局。3.0 中的树木和破坏块索引经八图实测对照后由 `legacy-round.js` 迁移。单机菜单不创建房间网络连接。联机使用独立构建入口，详情见 [MULTIPLAYER.md](MULTIPLAYER.md)。
- **声音**　`feedback-settings.js` 管理六类事件的默认组合，`feedback-panel.js` 提供试听与导入，`feedback-audio.js` 按需解码，`feedback-cues.js` 包含十种标记。开枪、环境和命中分别混音。常规构建使用已烘焙音库。

## 验证命令

```powershell
npm test
npm run test:systems
npm run test:arena
npm run test:integrated
npm run test:netview
npm run stability
npm run verify
```

浏览器回归需本机 Edge。当前验收脚本使用 `tests/background.mjs`，在导航前禁止指针锁定、鼠标捕获、全屏和窗口聚焦。单元测试只在内存中创建档案。画质和稳定性记录见 [PERFORMANCE.md](PERFORMANCE.md)。

## 资产与许可

[LICENSE](LICENSE) 是本项目的 MIT + NO CLAUDE 许可，第三方内容单独遵循 [THIRD_PARTY.md](THIRD_PARTY.md)、[武器许可](WEAPON-CREDITS.md) 和 [场景署名](FIELD-CREDITS.md)。第三方模型许可不会因项目的 MITNC 许可改变。

常规构建只使用项目内编译的资源。重新烘焙手部、头部、植被和场景时，需另取相应的 CC0 输入，转换入口见 `tests/pack-glove.py`、`tests/actor-pack-head.mjs`、`tests/field-tree-bake.py` 与 `tests/pack-scenery.mjs`。原始枪模包不随源码分发。重新录制和制作音效的辅助工具在 lab 与 tools/foley 下，日常构建无需原始录音。
