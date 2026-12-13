# v6 · GitHub / 开源资源调研：体位图解与人体模型

日期：2026-11-19　　调研人：Claude　　范围：只查现成的，不造轮子

先说结论：

> **没有任何现成的「体位图解集」能直接替换看板插画。** 最接近的是 Wikimedia 上一张 CC BY-SA 的十体位插画，画得很好，但风格是彩色写实，和古籍线稿不搭。
> **人体模型的瓶颈不是摆姿库，是模型本身。** mannequin.js 已经是最省事的摆姿工具，问题在人偶体型。换模型就能解决「臀部扁平、腹部过度、关节拼接感」——推荐 MakeHuman（CC0 资产）生成真实人体 → Blender 转 GLB → three.js 摆姿。
> 真正的成本不在模型，在**给 59 个体位逐个摆姿势**，约 30–60 小时。

---

## 一、现成体位 / 性教育图解

### 找到的

| 项目 | 许可证 | 内容 | 能用吗 |
|---|---|---|---|
| [vise950/Libido](https://github.com/vise950/Libido) | **无许可证** | Flutter App，`assets/images` 下 98 张体位 PNG（`ic_afternoon_delight.png` 等，每张 60–95 KB） | **不能**。仓库没有 LICENSE，默认保留所有权利；图源疑似 sexpositions.club，商用必踩雷 |
| [raminr77/random-sex-position](https://github.com/raminr77/random-sex-position) | MIT（**只覆盖代码**） | React 小工具，`public/images/positions/` 有图 | **不能**。MIT 只覆盖代码，抓来的图不受 MIT 保护 |
| [lachlanjc/gasp](https://github.com/lachlanjc/gasp) | 无 | Planned Parenthood 的 zine 网站 | 不能，无插图资产 |
| [Wikimedia: Sex positions diagram.png](https://commons.wikimedia.org/wiki/File:Sex_positions_diagram.png) | **CC0** | 1155×810，三个火柴人的三角示意图 | 能，但只是示意图，没有解剖细节 |
| [Wikimedia: 10 Vaginal Sex Positions.png](https://commons.wikimedia.org/wiki/File:10_Vaginal_Sex_Positions.png) | **CC BY-SA 4.0** | 1556×1012，10 张彩色写实插画，人体结构准确、有光影 | **最接近的一张**，见下 |

样图已下载：`v6/ref/ten-positions.png`、`v6/ref/commons-positions.png`、`v6/ref/commons-triangle.svg`。

### 「10 Vaginal Sex Positions」值不值得用

画得确实好，第 5 格就是后入（doggy），和虎步同一个姿势。问题三条：

1. **风格不搭。** 彩色写实、有皮肤渐变和阴影，放进深色古籍主题的看板会像贴错图。
2. **CC BY-SA 4.0 有传染性。** 署名 + 相同方式共享——用了它，那张派生图必须也以 CC BY-SA 发布。自己看的看板无所谓，将来要商业化就麻烦。
3. **只有 10 个通用姿势**，和九法（龙翻/虎步/猿搏…）对不上号，还得逐个找对应关系。

结论：**不能直接当看板插画画用**。可以当「用户参考图」，或者只作为姿态正确性的对照物。

### 其他途径

- 搜了 `sex position svg`、`kamasutra`、`sex-ed`、`erotic art svg`，GitHub 上全是 App/网站/加密诗，**没有一个图解集**。
- 商业图库（Shutterstock 等）有质量很高的线稿集，但要付费，不在本次范围。

**这条路的结论：现成图解集不存在（或风格不适配）。要么继续自制，要么改风格去迁就写实插画。**

---

## 二、高质量 rigged 人体 GLB/GLTF（CC0/CC-BY）

### 找到的

| 来源 | 声称许可 | 实际情况 |
|---|---|---|
| GitHub 全站搜 `rigged human glb` / `character rig gltf` | — | **没有真人级模型**，命中的是动作重定向工具、体素小人、科幻角色 |
| [three.ws 资产目录](https://three.ws)（1306 个角色） | 号称 CC0 | **实测不是**：API 返回的每个角色 `license` 字段都是 `"Mixamo"`，GLB 从 Mixamo 转出，单个 4–73 MB |
| [KhronosGroup/glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets) | 各模型自带 | 只有 CesiumMan / RiggedFigure 这类低模，不是真人 |
| Sketchfab CC0 区 | CC0 | 有，但以低模/风格化为主，真人级带骨骼的极少；**本次未能逐条核实**（页面是 JS 渲染，抓不到列表） |

**这条路的结论：GitHub 上没有能直接用的高质量 CC0 真人模型。** 想要真实人体，只能走「生成器」路线（下一节）。

---

## 三、MakeHuman（最推荐）

- 仓库：[makehumancommunity/makehuman](https://github.com/makehumancommunity/makehuman)，1658★，最后推送 2024-08-19
- 版本：**1.3.0，2024-04-28 发布**
- 许可：**资产 CC0**（官方原文：*"All core assets are shared under Creative Commons, CC0"*，可商用、无需署名、可改）；程序 AGPL
- 官网状态：论坛已永久关闭，改为静态站 `static.makehumancommunity.org`。文档和资产还在，社区活跃度在下降

**Windows 能不能装：能。** 官方安装说明原文：下载 zip，解压，双击 `makehuman.exe`。绿色版，不用装。

**能调什么**：性别、年龄、身高体重、肌肉量、臀腹大小、体脂分布——正好对着你说的「臀部扁平、腹部过度」。

**导出链路**（关键，也是最容易卡住的一步）：

```
MakeHuman 调体型 → 导出 FBX/DAE（glTF 需装社区插件，不稳）
      → Blender 导入 → 导出 GLB（带骨骼 + 蒙皮）
      → three.js GLTFLoader 加载 → 读 bones 摆姿势
```

**质量**：连续网格、没有关节球和接缝，体型真实。你提的三个问题全部消失。

**工作量**：

| 步骤 | 估时 |
|---|---|
| 装 MH + 生成男女两个体型 | 1 h |
| 导出 + Blender 转 GLB（含骨骼检查） | 1–2 h |
| three.js 里做一个骨骼旋转界面（比现在的 capsule 摆姿多一层蒙皮渲染） | 4–6 h |
| 每个姿势摆 + 渲染 | 0.5–1 h × 59 |

---

## 四、SMPL-X / AMASS

- 模型：[vchoutas/smplx](https://github.com/vchoutas/smplx)，2768★
- 许可：**非商业学术许可**。LICENSE 原文：*"Software Copyright License for non-commercial scientific research purposes"*。模型文件要注册账号、签协议才能下
- 配套：[Meshcapade/SMPL_blender_addon](https://github.com/Meshcapade/SMPL_blender_addon) 289★，Blender 里直接加 SMPL-X 人体、调体型、摆姿势。**该仓库已停更**，转到 MPI 的 GitLab
- 质量：**这一档里最高的**。真实人体形态（臀、腹、肌肉都对），连续网格，带体型 blendshape

**成本**：注册 0.5 h；Blender + 插件 1–3 h；摆姿仍是逐个来。Python 直跑（PyTorch + smplx + 渲染器）要 2–3 h 环境，且**没有现成的摆姿 UI**，摆姿势比 Blender 插件麻烦得多。

**限制**：非商业。你自己看没问题，商业化不行。

---

## 五、Mixamo

- 需 **Adobe 账号**才能下载，本次无法核实其条款原文（页面抓不到），以下按公开惯例：
  - 免费，可商用
  - **不可把模型本身再分发/转卖**（可以把它用在你的作品里）
- 质量：角色是真人扫描级，骨骼标准（Mixamo 骨架），自带动作库
- 规模：three.ws 镜像里就有 1306 个，单个 4–73 MB

**用不用**：如果看板只在自己电脑/内网看，风险很低；如果 HTML 会发出去（模型嵌在文件里＝再分发），就越线了。**先决定看板会不会外发。**

---

## 六、其他 WebGL 摆姿工具

查下来一个事实：**摆姿库不是瓶颈。** mannequin.js 的「关节角度 API」已经是最省事的；换成 three.js + 真实 GLB，摆姿方式几乎一样（改骨骼旋转），差别只在模型渲染质量。

所以「换库」没有意义，「换模型」才有意义。

---

## 最终推荐

### 路线 A（推荐）：MakeHuman → GLB → three.js

- **许可最干净**：资产 CC0，产物可以随便用、随便发
- **质量够**：真实人体，没接缝，体型可调
- **和现有管线衔接**：`posepart.html` 那套「摆姿 → 正交渲染 → 轮廓提取 → SVG」的流程一行不用改，只把模型换掉
- **代价**：模型管线 6–9 h

### 路线 B（最快出效果）：Mixamo

- 已经有现成的高质量角色和动作，下载即用
- 硬门槛是 Adobe 账号；分发有风险，只适合内部使用

### 路线 C（质量最高）：SMPL-X + Blender 插件

- 形态最真实，但要注册、非商业、环境重

### 不要做的

- 继续在 mannequin.js 上调参数。那是几何人偶，臀腹是球体堆的，参数调不出真实体型。

---

## 工作量总账（路线 A）

| 项 | 小时 |
|---|---|
| 模型管线（装 + 生成 + 转 GLB + 摆姿界面） | 6–9 |
| 虎步一个姿势重做验证 | 1–2 |
| 其余 58 个体位 | 30–60 |
| **合计** | **37–71** |

模型只占 20%，摆姿势占 80%。这点要先想清楚：**换模型能解决「不像人」，但解决不了「59 个姿势的体力活」。**

---

## 核实说明

- **已核实**（本次直接抓取）：GitHub API 的 star/许可证/推送时间；Wikimedia Commons API 的许可证与尺寸；MakeHuman 官网的版本、许可原文、Windows 安装说明；SMPL-X 的 LICENSE 原文；Meshcapade 插件的 README 与停更声明；three.ws 目录接口返回的 license 字段。
- **未核实**：Sketchfab 的 CC0 模型清单（页面 JS 渲染，抓不到）；Adobe Mixamo 条款原文（站点拒绝抓取）；两者都按公开惯例描述，正式采用前需人工打开页面确认。
