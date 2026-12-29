<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="referrer" content="no-referrer">
<title>断层行动 · V4 动作验收</title>
<style>%CSS%</style>
</head>
<body>
<svg aria-hidden="true" style="position:absolute;width:0;height:0"><symbol id="mark" viewBox="0 0 64 44"><path fill="currentColor" d="M0 42 24 2H36L12 42ZM19 42 43 2h12L31 42ZM38 42l23-38v20L50 42Z"/></symbol></svg>
<div id="loading" role="status">
  <svg class="stamp" aria-hidden="true"><use href="#mark"/></svg>
  <div class="loaderInfo"><b>断层行动 <em>V4</em></b><span id="loadNote">正在读取本地模型与原画</span></div>
  <i></i>
</div>
<div id="shell">
  <header class="mast">
    <h1><svg class="logo" aria-hidden="true"><use href="#mark"/></svg>断层行动</h1>
    <div class="subtitle">动作验收 <span>V4</span></div>
    <div class="mapTools">
      <label class="selectBox" title="游戏战区"><i data-icon="MapPin"></i><select id="map" aria-label="游戏战区"></select></label>
      <label class="selectBox" title="游戏画质"><i data-icon="Layers"></i><select id="quality" aria-label="游戏画质"></select></label>
    </div>
    <nav class="tools" aria-label="对照选项">
      <button id="compare" title="原模与优化版同帧对照 · V" aria-label="原模对照"><i data-icon="SquareSplitHorizontal"></i><span>原模对照</span></button>
      <button id="reference" title="显示原画 · C" aria-label="参考图"><i data-icon="Images"></i><span>参考图</span></button>
      <button id="skeleton" title="显示骨架 · B" aria-label="骨架"><i data-icon="Bone"></i><span>骨架</span></button>
      <button id="help" class="iconBtn" title="快捷键与验收说明 · ?" aria-label="快捷键与验收说明"><i data-icon="CircleHelp"></i></button>
    </nav>
  </header>
  <main>
    <section class="workbench" aria-label="实机画面与播放器">
      <div class="cameraBar">
        <div class="views" role="group" aria-label="标准机位">
          <button data-view="0" title="正面 · 1">正面</button>
          <button data-view="1" title="侧面 · 2">侧面</button>
          <button data-view="2" title="背面 · 3">背面</button>
          <button data-view="3" title="斜视 · 4">斜视</button>
        </div>
        <label class="selectBox followBox" title="部位跟随"><i data-icon="Focus"></i><select id="follow" aria-label="部位跟随"></select></label>
        <button id="spin" aria-label="自动环绕" title="自动环绕 · O"><i data-icon="Orbit"></i><span>环绕</span></button>
        <button id="gauge" aria-label="侧视标尺" title="切到侧视跟拍，显示固定地面刻度 · G" hidden><i data-icon="Ruler"></i><span>侧视标尺</span></button>
        <div class="push"></div>
        <button id="snap" class="iconBtn" title="保存实机画面为 PNG" aria-label="保存画面"><i data-icon="Camera"></i></button>
        <button id="focusMode" class="iconBtn" title="沉浸画面 · F" aria-label="沉浸画面"><i data-icon="Maximize2"></i></button>
      </div>
      <div class="panes">
        <section id="sheet" aria-label="原画参考" hidden>
          <div class="sheetHead"><strong id="artName"></strong><button class="iconBtn" id="closeSheet" title="关闭原画" aria-label="关闭原画"><i data-icon="X"></i></button></div>
          <nav id="artTabs" aria-label="原画图纸"></nav>
          <div id="guideToolbar" hidden>
            <div class="guideSelectRow"><select id="guideSelect" aria-label="动作参考编号"></select><button id="guideMatch" title="切到与参考对应的角色动作与近景机位">匹配机位</button></div>
            <div id="guideTabs"></div>
            <div id="loopControl" hidden>
              <button id="syncLoop" title="参考随游戏进度逐帧，或按原速独立循环">跟随进度</button>
              <button id="offsetBack" title="参考相位提前一帧" aria-label="参考上一帧">−</button>
              <span id="loopStep"></span>
              <button id="offsetNext" title="参考相位延后一帧" aria-label="参考下一帧">＋</button>
            </div>
            <div id="guideKind"></div>
          </div>
          <button id="enlarge" title="放大原图"><img id="paper" alt=""><canvas id="artFrame" hidden></canvas><i data-icon="ZoomIn"></i></button>
          <p id="artCaption"></p>
        </section>
        <section id="viewport" aria-label="3D 画面，拖动旋转，滚轮缩放，右键平移" tabindex="0">
          <div id="caption" class="overlay">
            <div class="eyebrow"><i></i><span id="code"></span></div>
            <h2 id="clipName"></h2>
            <small id="clipId"></small>
          </div>
          <span id="rulerInfo" class="overlay" hidden>长线 50 cm · 短线 10 cm</span>
          <div id="pairLabels" class="overlay" hidden><span id="labelLeft"></span><span id="labelRight"></span></div>
          <div id="kitInfo" class="overlay">
            <button id="showActor" title="选择干员"><i data-icon="UserRound"></i><span></span></button>
            <button id="showGun" title="选择武器"><img alt=""><span></span></button>
          </div>
          <div class="zoomBar overlay">
            <button id="zoomIn" class="iconBtn" title="放大" aria-label="放大"><i data-icon="Plus"></i></button>
            <button id="zoomOut" class="iconBtn" title="缩小" aria-label="缩小"><i data-icon="Minus"></i></button>
            <button id="reset" class="iconBtn" title="复位镜头 · R" aria-label="复位镜头"><i data-icon="RotateCcw"></i></button>
          </div>
          <button id="exitFocus" class="iconBtn" title="退出沉浸画面 · F / Esc" aria-label="退出沉浸画面"><i data-icon="Minimize2"></i></button>
          <div id="working" role="status" hidden>正在切换资源</div>
          <div id="toast" role="status" hidden></div>
        </section>
      </div>
      <div id="supportReadout" hidden title="对渲染靴底前、后两片区域抽样。相对场地地面，负值表示低于地面。">
        <span>鞋底离地 · 后跟 / 前掌（毫米）</span>
        <b id="leftFootReadout"></b><b id="rightFootReadout"></b>
      </div>
      <div class="statusBar">
        <label class="selectBox tierBox"><select id="lod" aria-label="模型精度">
          <option value="near">近景</option><option value="mid">中景</option>
          <option value="far">远景</option><option value="original">原模</option>
        </select></label>
        <span id="triangles" title="当前可见的角色和装备三角面，不计武器和场景"></span>
        <div class="push"></div>
        <span id="resolution"></span>
        <button id="stats" aria-label="帧耗时与资源详情" title="展示实际渲染间隔与资源数据"><i data-icon="Activity"></i><span id="timing">帧耗时</span><i data-icon="ChevronRight"></i></button>
      </div>
      <div class="player">
        <div class="transport">
          <button class="iconBtn" id="stepBack" title="上一采样帧 · ←" aria-label="上一帧"><i data-icon="StepBack"></i></button>
          <button class="iconBtn" id="play" title="暂停 · 空格" aria-label="暂停"><i data-icon="Pause"></i></button>
          <button class="iconBtn" id="stepNext" title="下一采样帧 · →" aria-label="下一帧"><i data-icon="StepForward"></i></button>
        </div>
        <div class="timeline">
          <div id="marks"></div>
          <input id="seek" type="range" min="0" max="1" step="any" value="0" aria-label="动作时间轴">
          <div class="ticks"></div>
        </div>
        <div class="clock"><b id="clock"></b><span id="frame"></span></div>
        <div class="playTools">
          <button class="iconBtn" id="loop" title="循环当前动作 · L" aria-label="循环"><i data-icon="Repeat"></i></button>
          <label class="selectBox"><select id="speed" aria-label="播放倍速">
            <option value=".1">0.1×</option><option value=".25">0.25×</option>
            <option value=".5">0.5×</option><option value=".75">0.75×</option><option value="1" selected>1.0×</option>
            <option value="1.5">1.5×</option><option value="2">2.0×</option>
          </select></label>
          <button id="tour" title="按清单连续播放全部动作 · P" aria-label="全动作巡览"><i data-icon="ListVideo"></i><span>全动作巡览</span></button>
        </div>
      </div>
    </section>
    <aside id="library" aria-label="干员、动作和武器选择">
      <nav class="tabs" aria-label="资源分类">
        <button data-tab="actors">干员 <em id="actorCount"></em></button>
        <button data-tab="actions">动作 <em id="actionCount"></em></button>
        <button data-tab="guns">武器 <em id="gunCount"></em></button>
      </nav>
      <div id="actorsPanel" class="panel" hidden>
        <section id="brief" aria-label="技能与专属任务"></section>
        <div class="listHead"><b>出战外观</b><span>3 套原装　12 套任务装</span></div>
        <div class="scroll" id="actorsList"></div>
      </div>
      <div id="actionsPanel" class="panel">
        <section class="motionOptions" aria-label="四向步态">
          <div class="pairs"><div>
            <button id="bare">空手</button><button id="armed">持枪</button>
          </div><div>
            <button id="walk">步行</button><button id="run">奔跑</button>
          </div></div>
          <div class="direction">
            <button data-dir="Left"><kbd>A</kbd>左</button><button data-dir=""><kbd>W</kbd>前</button>
            <button data-dir="Back"><kbd>S</kbd>后</button><button data-dir="Right"><kbd>D</kbd>右</button>
          </div>
          <div id="runTools" class="specialRow" hidden>
            <button id="naturalMotion" title="优化后的实战跑姿">新跑姿</button>
            <button id="sourceMotion" title="原始 V4 跑步片段，同步保留游戏武器">原轨</button>
            <button id="compareMotion" title="用同一模型并排比较两种跑姿">跑姿对照</button>
            <button id="runReference" title="查看 B08、C10 和 L02、L04 循环参考">循环参考</button>
          </div>
          <div id="climbTools" class="specialRow" hidden>
            <select id="climbHeight" aria-label="训练障碍高度">
              <option value="0.72">低台 · 0.72 米</option><option value="1.42">平台 · 1.42 米</option><option value="1.76">高墙 · 1.76 米</option>
            </select>
            <button id="climbReference">攀越参考</button>
          </div>
        </section>
        <div class="lookup">
          <label><i data-icon="Search"></i><input id="findAction" type="search" autocomplete="off" maxlength="48" placeholder="搜索动作或英文名" aria-label="搜索动作"></label>
          <select id="kind" aria-label="动作来源">
            <option value="all">全部动作</option><option value="source">原始片段</option>
            <option value="check">检查姿势</option><option value="added">补做动作</option><option value="procedural">程序动作</option>
          </select>
        </div>
        <div class="scroll" id="actionsList"></div>
        <div class="listFoot">
          <button id="prevClip" title="上一动作 · ["><i data-icon="ChevronLeft"></i>上一动作</button>
          <span id="clipIndex"></span>
          <button id="nextClip" title="下一动作 · ]">下一动作<i data-icon="ChevronRight"></i></button>
        </div>
      </div>
      <div id="gunsPanel" class="panel" hidden>
        <section class="parts">
          <div id="gunIntro"></div>
          <div id="paints" role="group" aria-label="武器涂装"></div>
          <details id="fittings"><summary><i data-icon="SlidersHorizontal"></i>配件改装 <span id="fitted"></span><i data-icon="ChevronDown"></i></summary>
            <div id="slots"></div>
          </details>
        </section>
        <div class="lookup">
          <label><i data-icon="Search"></i><input id="findGun" type="search" autocomplete="off" maxlength="48" placeholder="搜索型号、昵称或编号" aria-label="搜索枪械"></label>
          <select id="family" aria-label="武器类型"></select>
        </div>
        <div class="scroll" id="gunsList"></div>
        <div class="listFoot">
          <button id="prevGun" title="上一件武器"><i data-icon="ChevronLeft"></i>上一件</button>
          <span id="gunIndex"></span>
          <button id="nextGun" title="下一件武器">下一件<i data-icon="ChevronRight"></i></button>
        </div>
      </div>
    </aside>
  </main>
</div>
<dialog id="detail">
  <div class="dialogHead"><h2 id="dialogTitle"></h2><button class="iconBtn" id="closeDetail" aria-label="关闭详情" title="关闭 · Esc"><i data-icon="X"></i></button></div>
  <div id="detailContent"></div>
</dialog>
<dialog id="fullArt">
  <div class="dialogHead"><h2 id="artTitle"></h2><button id="artZoom" aria-label="切换原图缩放">放大</button><button class="iconBtn" id="closeArt" aria-label="关闭原图"><i data-icon="X"></i></button></div>
  <div id="artArea"><img id="originalImage" alt=""></div>
</dialog>
<noscript>请在启用 JavaScript 和 WebGL 2 的 Edge 或 Chrome 中打开此页。</noscript>
<!-- BUNDLE -->
</body>
</html>
