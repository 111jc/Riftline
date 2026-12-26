# Riftline 2.1.0 开发说明

适用许可见 LICENSE 和 THIRD_PARTY.md。

## 本地构建

1. 推荐使用 Node.js 25。执行 npm install 获取 package.json 中固定版本的依赖。
2. npm run build 输出断层行动.html。完整页面可直接用浏览器打开。编辑 src 文件后请重新构建。
3. Windows 64 位桌面版在 PowerShell 中运行 ./tools/package-windows.ps1，需要 .NET Framework 4.8 编译器及 WebView2 Runtime。桌面版目录内含微软 WebView2 SDK 1.0.3537.50 的 x64 运行库、许可和通知文件。
4. npm run test:v2 构建测试页面并运行新版玩法、干员、地图、载具和联机协议测试。浏览器测试使用本机 Microsoft Edge。npm run release-asset 生成可上传的 Riftline.html。发布规则与联机接口详见 UPDATE.md。

## 模块

- main.js、ui.js、v2.css、viewer.js 管理界面、输入、干员展示和离线窗口消息。
- game.js、director.js、navigation.js、campaign.js、outbreak.js、smoke.js 管理战斗、关卡、烟雾和 AI。
- input.js、recoil.js、impact.js、audio.js 处理鼠标输入、后坐力、命中与声音反馈。
- session.js 提供传输接口和单机测试通道，默认不建立外部连接。
- field 系列文件负责原创地图、破坏、碰撞与贴图。op 系列负责角色和枪械，fleet 系列负责交通工具。src 中的压缩贴图与烘焙数据都是构建输入，无需重新下载。
- renderer.js、film.js、atmosphere.js、reflection.js、weather.js 负责渲染和气候。
- tools/GameHost.cs 和 tools/ReleaseChannel.cs 是 Windows 主窗口与自动更新器。引擎和界面的开源依赖许可证会嵌入 HTML。

