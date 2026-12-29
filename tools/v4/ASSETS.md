# V4 资源库

本目录中 bake.mjs、glb.mjs、simplify.mjs、islands.mjs、sole.mjs、occlusion.mjs 与 asset-* 文件构成三套原装的分级工具和图像核验流程。新增服装、武器 IK、动作控制器、互动检查与通用 GLB 导出由相邻模块负责。游戏的公开使用条件沿用项目许可。meshoptimizer 仅在本地构建时使用，保留 [原 MIT 许可](LICENSE.meshoptimizer.md)。

## 从源文件重建

在游戏源码根目录运行。沿用项目现有的 Three.js 0.180 与 esbuild。分级器依赖 tools/v4/package-lock.json 锁定的 meshoptimizer 1.3.0。若缺这个依赖，先以 npm ci --prefix tools/v4 安装。默认源目录为 D:\断层行动\断层行动_M01_V4_男性干员完整包\Faultline_M01_V4\Models。可用环境变量 RIFTLINE_ASSET_ROOT 改写资产根，或直接用 V4_MODELS 指定 Models 文件夹。原文件只读。

~~~powershell
node tools/v4/bake.mjs
node tools/v4/asset-check.mjs
node tests/v4-qa-assets.mjs
~~~

第一条命令只重建 assets/v4 下的四个 GLB 和 manifest.json。设置 V4_BAKE 为测试目录时改写该目录，同时影响 node-assets.mjs、asset-check.mjs 和 asset-frames.mjs。标准游戏、验收页及通用导出始终读取 assets/v4，下游构建前应确保此处是需要的版本。

- 每档一个资源库。M01、OP01、OP05 共享大部分衣体，按实际属性指纹去重，保留各自不同的顶点色、额外网格与形态键。far.glb 同时承载三套核对一致的 39 段动画、五张贴图与材质参数。其余档位在运行时复用这套资料。
- 这些 GLB 是运行时资源库。直接把整个库作为一个角色导入外部工具会看到叠放的三个预设。可编辑的独立成品请用交付目录中的干员模型，或使用同目录 export-operators.mjs 生成。
- src/v4/embedded.js 仅注册 far、mid 与 near。src/v4/originals.js 只在验收与测量时导入。两者都要求构建器将 GLB 字节 gzip 后用 Base64 字符串内嵌。首次请求某档才解压。发布游戏不请求网络，也不需要 meshoptimizer 运行库。
- src/v4/assets.js 按档合并正在进行的加载，按预设提供缓存模板。每个角色用 cloneV4(template) 克隆一套 70 骨骼及独立形态权重，与同档其他角色共享几何、材质、纹理和动画。修改衣物前要复制所需缓冲。角色销毁时先释放附加衣物、工具与克隆的 Skeleton，再归还每次成功的 loadV4(base,lod)。闲置时常规档保留 20 秒，原模保留 1.5 秒。disposeIdleV4() 可强制回收未引用的层。
- Node 自动化只需导入 tools/v4/node-assets.mjs 注册文件源，再从 src/v4/assets.js 导入相同 API。Node 没有原生浏览器图像解码，此路径的 Texture 为占位对象，适用于几何、骨骼、动画检查。位图逐字节一致性由原 GLB 校验，材质表现使用独立 Edge 上下文实际渲染。registerSourceV4() 可在首次加载前改用原包 GLB 测单独原模，避免在已有未释放引用时切换注册源。

## 分级方法

- 在每件装备内部从 15 个投影轴分别采样近、远深度，标记静置姿态下可能暴露的顶点。预处理阶段将这些顶点与脚掌接触点锁定，先以较低误差限制简化内侧。深度测试结果不会直接删面。主阶段再按部件预算综合法线、顶点色、UV、骨权重和形态位置与法线误差进行折叠。
- 连接岛策略针对原包的参数化缝线、鞋眼、两股鞋绳与鞋跟齿块。近景保留线条轮廓及鞋眼，较远时精简小于可见尺度的部件。原版拓扑发生变动时，应先重查组件尺寸规则和脚底极限点，重新进行图像对比。
- 正式分级只选择原始顶点，重新生成索引和访问器边界。原模对照保留每个源网格的原始数据。manifest.json 的 qemCost 是带属性权重的代价函数，不能直接换算成毫米或视觉还原度。interiorPass 是主简化前的内侧预处理减面数量。
- asset-check.mjs 逐项核对保留顶点与原模的属性、动画资源共享、绑定、释放、空面和三套脚部几何一致性。随后在 4,419 个真实采样时刻比较原版与各档的最低点，核对脚掌滚动时的高度。与游戏碰撞、步速、额外 IK 和战斗组合有关的检查由各自测试脚本处理。

## 同镜头回归流程

需要本机 Edge、项目现有 playwright-core 与 Python 的 NumPy、OpenCV。采集时避免同时运行其他显卡计时测试。所有浏览器上下文为独立离线上下文。

~~~powershell
node tools/v4/asset-frames.mjs --all
python -X utf8 tools/v4/asset-metrics.py
node tools/v4/asset-life.mjs
node tools/v4/review-build.mjs
node tools/v4/asset-field.mjs
node tools/v4/asset-bench.mjs
node tools/v4/asset-report.mjs
node tools/v4/asset-proof-check.mjs
~~~

- asset-frames.mjs 输出独立光照的 3 套 × 17 镜头 × 4 档 204 张 PNG。为隔离减面影响，直接采样原版动画并隐藏手持道具。可用 --brief 仅做 M01 试片，正式统计使用 --all。asset-metrics.py 只读 PNG，按前景蒙版测量轮廓、RGB 平均绝对误差和亮度结构相似性。asset-life.mjs 重复 24 轮加载、绘制与释放。
- asset-field.mjs 使用动作验收页的同一套游戏逻辑，采集地图中的 25 个双幅画面并对比骨骼世界矩阵。asset-bench.mjs 在相同场景构建 1 名和 8 名错开相位的 M01，记录全场景绘制、首次及热切换时间、JS 提交、浏览器刷新间隔和连续渲染时间。GPU 批量测量使用 EXT_disjoint_timer_query_webgl2 和单像素读回。V4_REPEAT、V4_SAMPLES 可设置轮数及帧数。原始报告采用 3 轮、每轮 40 帧两种计时方式。
- V4_FRAMES 指定独立图像和几何检查数据目录，默认 tests/v4-output/assets/final。V4_FIELD 指定游戏场景图像、计时目录，默认 tests/v4-output/assets/field-final。V4_REVIEW 指定实机动作 HTML。V4_PROOF 指定报告输出目录，默认 D:\断层行动\V4实机验收\模型优化。
- asset-report.mjs 需要同一版验收网页的地图截图和计时、完整独立光照图及结构检查记录。生成离线同帧对照、可打印 HTML、Markdown 和原始记录。asset-proof-check.mjs 以禁用硬件加速的独立浏览器验证 178 组 UI 切换及 237 张 PNG 的文件摘要。报告页按相邻路径链接动态验收网页与图片，复制时保留相对目录。

