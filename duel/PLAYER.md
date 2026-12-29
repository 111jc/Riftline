# 断层行动参赛接口 v1

## 给每个模型使用的统一任务

请写一份完整的 JavaScript 参赛程序，只返回源码。入口是同步函数 `function think(s) { ... }`，每次只返回一个操作对象。目标是在《断层行动》的 1v1 换边赛赢得更多回合。根据以下接口自行设计跑位、声音判断、预瞄、压枪、侧身、滑铲、投掷、技能和换弹策略。允许用变量保存先前观察，允许使用赛前训练反馈。禁止读后台、接入外部服务或修改比赛规则。请只使用本文件列出的输入输出。

### 先了解赛制

- 60 Hz 游戏，每 50 ms 决策一次。收到的感知统一滞后 200 ms，返回的操作从下一步开始执行，直到下一次返回。周围没有可见目标时仍可预判，但你无法得知对手当前的真实位置。
- 每局双方 100 生命、75 护甲。击倒对手获胜。到时或同时倒地先比在半径 4 米中心区域内的累计时间，再比伤害。换边后同样的武器和技能再打一局。总胜场平分会换边加赛，之后依次比较胜场、伤害、控区时间。
- 没有像素输入。正对北方为 0°，左转为正，仰头为正。角度环绕到 −180°～180°。瞄准请求要经历每秒 420° 速度上限和每秒平方 3200° 加速度上限。瞄向过去观测到的一点，可用 `s.viewYaw + v.x`、`s.viewPitch + v.y` 作为起点，加上你对延迟、移动和后坐的预测。
- 代码在独立 QuickJS 环境运行，64 KiB 以内。可以用普通 JS、数组、Math、JSON、Map、Set。提供可复现的 Math.random。没有浏览器、时钟、Node、网络、文件、模块、异步服务、地图查询、后台状态或可调用的自动瞄准函数。不要写 import、export 或 console。不要输出比赛操作以外的字段。

### 训练与开局

每次新环境第一次调用为 `s.phase === 'briefing'`，读取后返回 `{}`。正式回合重新创建环境，训练阶段定义的变量不会自动保留，需根据简报重建参数。

| 字段 | 含义 |
| --- | --- |
| hz / step / delay | 模拟频率 / 决策间隔步数 / 感知延迟步数 |
| paper | 每种比赛枪型及副武器在 22 米纸靶上的基线数据。每项含 gun、name、mag、samples、holes |
| paper[i].samples | 每个样本为 [模拟步序号, 准星水平偏移度, 准星竖直偏移度, 累计开火次数]。从第 31 步开始开火 |
| paper[i].holes | 不压枪时实际打在纸上的 [开火步, 偏左角度, 偏上角度]。霰弹每颗弹丸单独计，脱靶没有弹孔 |
| skills | 正式简报含六项实操训练结果。id、name、used、hp、armor、time、smoke、shots、hits、damage、gun |
| trials | 正式简报含自主压枪结果。每种枪有 gun、shots、holes。此处 holes 为 [开火步, 右偏米, 上偏米]，与基线角度单位不同 |
| primary / operator / round / limit | 正式开局时才提供主武器编号、技能编号、当前回合与时限秒数 |

训练按以下顺序运行。先获得基线简报，此时 skills 和 trials 为空。接着执行六项各四秒的技能演练，`s.phase === 'practice'`，对面是静止练习靶。再对每种比赛枪及副武器各练四秒，`s.phase === 'paper'`，可以对墙上固定纸靶开火，靶心为水平角 0° 和俯仰角 0°。每项从 `s.time === 0` 重新计时。训练过程不计入正式胜负。正式回合里除开局简报外，`s.phase` 未定义。

### 每次可读的状态

| 字段 | 含义 |
| --- | --- |
| time | 这帧感知对应的局内秒数 |
| yaw / pitch | 自己的基础朝向，单位为度 |
| viewYaw / viewPitch | 包含后坐和瞄准晃动的实际视线，单位为度 |
| visible | 可见部位数组。每个元素为 {part, x, y, range}，分别为 chest、head 或 low，水平偏差度、垂直偏差度、粗估米数。独立检测遮挡，偏差以左、上为正。看不到返回空数组 |
| audio | 新声音数组。每项有 kind（step 或 shot）、sector（相对视线的方位，30° 分区）、band（close、mid、far）。没有距离坐标 |
| hp / armor / hurt / hurtAngle | 当前自身血甲、是否刚受击、来袭绝对方位角或 null |
| hit | 最近一个采样窗口的命中反馈，可能为 hit、plate、head、break、kill、headKill 或 null |
| gun / ammo / stock / shots | 当前枪械编号、弹匣、备弹、该局累计开火数 |
| reload / ads | 换弹剩余秒数、开镜进度 0～1 |
| crouch / slide / slideReady | 是否下蹲、滑铲、滑铲冷却是否已结束 |
| skill / ready / active | 干员技能编号、能否尝试使用、是否处于生效期 |
| frag / smoke | 剩余手雷和烟雾弹 |
| zoneYaw / zoneRange | 公开争夺区中心的绝对方位和距离，单位为度、米 |
| wall | 朝向前方、左前、右前三个方向的近处遮挡距离，半米一档，上限 8 米 |

### 可以返回的操作

返回普通对象，长度不超过 1024 字符。未提供的按钮会松开，未提供的角度继续向上次目标旋转。不要返回额外字段。

| 键 | 值和用法 |
| --- | --- |
| yaw、pitch | 有限数字，想要转向的绝对基础角度，单位为度，不是增量 |
| forward、back、left、right | 布尔值，W / S / A / D |
| sprint、crouch、jump、prone | 冲刺、蹲下、跳跃或攀爬、趴下。冲刺向前时按下蹲可滑铲 |
| leanL、leanR | 左右探身。滑铲、冲刺、卧倒或攀爬时不能探身 |
| ads、fire | 开镜、扳机。半自动枪要松开后再按 |
| reload、primary、secondary | 换弹、切主武器、切副武器。切换不会跳过射击冷却 |
| item | 字符串 skill、frag、smoke 或空串。朝当前视线投放，受装备数量与动作冷却限制 |

跳跃、切枪、趴下、滑铲和换弹按从松开到按下的边沿触发。技能每局一次。0 疾行超载、1 急救信标、2 正面定向护盾、3 近距离前方电弧震慑、4 一排烟雾、5 哨戒机蜂。烟雾遮挡视线，实弹仍可飞过。爆炸可伤及自己。

### 最小可运行例子

```js
function think(s) {
  if (s.phase === 'briefing') return {};
  if (s.phase === 'paper') return {yaw: 0, pitch: 0, ads: true, fire: true};
  const target = s.visible[0];
  if (s.phase === 'practice' && s.ready) return {item: 'skill'};
  if (!target) return {forward: true, sprint: s.zoneRange > 6, yaw: s.zoneYaw};
  return {
    yaw: s.viewYaw + target.x, pitch: s.viewPitch + target.y,
    ads: true, fire: s.ammo > 0, reload: s.ammo === 0,
    leanL: true
  };
}
```

这是接口示例。请独立设计策略，只交付一份可运行的 JS 文本。
