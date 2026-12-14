# 3D 体位剪影 · 第二轮交接（主窗口 → 反重力）

日期：2026-12-14　主窗口已停手，`tools/3d/` 全部交回你。用户对主窗口调的结果不满意，姿势和发型都由你重做。

## 一、用户这次的原话要求

1. **胸部再调大一点**（主窗口已从 `mincup/0.35` 提到 `maxcup/0.85`，用户仍说小，可以再往上推）。
2. **发型要好看**。现在是"贴头短帽 + 几根长条"，用户明确说不行。参考图里是柔顺的大波浪长发，要有体积、有 S 弯、躺下时能铺开。
3. 姿势质量要过用户眼。主窗口调的 yuanbo 腿被压缩成两根细条，已确认不合格。

## 二、主窗口这一轮改了什么（你要知道，别重复推翻）

### `build_scene.py`

- **头发全部重写**，原因是原版把坐标写死在 z≈1.5–1.7，而 MPFB 人物经过 shape key 之后实际高 **2.13 m**、头骨中心在 z≈2.04，写死的头发全埋在身体里，所以"一点头发都没有"。
- 新增三个函数：
  - `measure_head(obj, rig)`：用 **评估后（shape key 已生效）** 的网格量出头骨包围盒、`neck_z`、`shoulder_z`、`top_z`。
  - `body_surface_y(verts, z)`：量给定高度处的背部表面 y（取 85 分位，避开手臂）。
  - `_cap_face_mask(...)`：发帽正面下半部分往颅内收，形成发际线。
- `build_male_hair / build_female_hair` 现在按实测头骨生成，签名变成 `(rig, mat, body, info)`。
- 人物造型宏：女 `proportions=min`（宽臀窄肩）、男 `max`、都 `minmuscle/minweight/maxheight`、`race=asian`、`influence=0.9`、女 `breast_influence=0.85 / maxcup / maxfirmness`。

### `poses3d.json`

- 新增 **gujing（固精）**：男正坐膝开 78°、女跨坐其上 -102°，两人髋距 0.26，女髋高 0.62，男贴地。
- 两个姿势 `camera.margin` 都改成 0.10（原来 0.20 取景太空）。

### 关键经验（省你踩坑）

- **`facing` 与 `pitch` 的语义**：`q_world = Rz(facing) @ Rx(pitch) @ Ry(-roll)`。`facing=0` 面朝 −Y（镜头），`90` 面朝 +X，`-90` 面朝 −X。两人面对面必须一个 `+90±δ`、一个 `-90±δ`，**同号会变成背对背**（主窗口在这上面浪费了 5 轮）。
- **`pelvis_world` 是髋骨世界坐标**，可以精确摆位；`ground_z` 会把该身体最低点贴到地面，两者同时用时 `ground_z` 后执行。
- **手臂穿模是剪影的解法**：手臂穿过对方身体的部分在剪影里自动消失。近侧手臂（朝镜头那一侧）必须垂下去贴住自己躯干，否则会从对方身后戳出一只手，非常像"挥手"。判定：`facing=78` 时近侧是右臂，`facing=-102` 时近侧是左臂。
- `auto_frame_camera` 取 `max(span_x, span_z*aspect)`，仰躺类姿势会被宽度撑大，人物偏小；必要时手工给 `camera.auto=false` + `ortho_scale`。
- 场景里人物总高 2.13 m，`pelvis` 骨在 z≈1.17（站立）。**不要再用 1.6–1.7 这类坐标去写死任何东西**。

## 三、当前输出状态

| 姿势 | 状态 | 问题 |
| --- | --- | --- |
| yuanbo | 有图，不合格 | 女方小腿正对镜头压缩成两根细条，腿读不出来；男方前倾过多 |
| gujing | 有图，可用 | 手臂处理已干净，但女方躯干几乎完全遮住男方，辨识度一般 |

产物在 `out/`：`*.png`（2048×1536 原始）、`*.svg`（1024×768 渐变）、`*_preview.png`。

## 四、要画的图：**27 张**（不是 23，主窗口已核对过）

数据源：`src/js/app.js` 的 `POSE_MAP`，共 59 个条目、用到 26 张图，其中 `match:"approximate"` 的有 **27 条**（原来说的 23 是错的）。
判定口径：同一张图被多个条目复用（如 `fold` 用 6 次、`rider` 用 6 次、`classic` 用 5 次），这些复用条目就是需要各自专属图的对象。

| # | id | 名称 | 出处 | 现用图 | 差距 |
| --- | --- | --- | --- | --- | --- |
| 1 | yuanbo | 猿搏 | 九法 | shoulder_holder | 图为跪姿托腿，本式为肩担其腿 |
| 2 | fengxiang | 凤翔 | 九法 | close_up | 图为全身俯贴的男上，本式强调肘撑低伏 |
| 3 | tushunhao | 兔吮毫 | 九法 | reverse_cowgirl | 图为反骑上身，本式强调慢、细、轻、柔 |
| 4 | yujielin | 鱼接鳞 | 九法 | rider | 图为骑乘，本式要求浅插 |
| 5 | bayi_anqi | 安气 | 八益 | deckchair | 图为仰卧抬腿，无高枕 |
| 6 | bayi_qianggu | 强骨 | 八益 | sidekick | 图为侧卧不对称，未区分左右腿 |
| 7 | bayi_tiaomai | 调脉 | 八益 | sidekick | 与强骨同图，左右腿对称式 |
| 8 | bayi_yiye | 益液 | 八益 | doggy_style | 图为通用后入，无骨盆垫高 |
| 9 | ssf_xuchoumou | 叙绸缪 | 三十法 | visitor | 图为站立相拥，可作前戏氛围图 |
| 10 | ssf_canchanmian | 蚕缠绵 | 三十法 | fold | 图为折腿，无四肢缠绕 |
| 11 | ssf_yantongxin | 燕同心 | 三十法 | classic | 图为标准男上，未体现直腿互抱 |
| 12 | ssf_feicuijiao | 翡翠交 | 三十法 | deckchair | 图为同类姿势示意 |
| 13 | ssf_kongfandie | 空翻蝶 | 三十法 | rider | 图为骑乘，本式为对坐撑膝 |
| 14 | ssf_yangaisong | 偃盖松 | 三十法 | fold | 图为折腿，无双腿交叉 |
| 15 | ssf_luanshuangwu | 鸾双舞 | 三十法 | slide | 图为俯卧相叠，本式为面对面贴合 |
| 16 | ssf_fengjiangchu | 凤将雏 | 三十法 | rider | 体型差是本式附加条件，图未体现 |
| 17 | ssf_yemayue | 野马跃 | 三十法 | shoulder_holder | 图为跪姿托腿，本式为双腿架肩 |
| 18 | ssf_jichengzu | 骥骋足 | 三十法 | deckchair | 图为同类姿势示意 |
| 19 | ssf_mayaoti | 马摇蹄 | 三十法 | shoulder_holder | 图为托腿，本式为一腿搭肩 |
| 20 | ssf_baihuteng | 白虎腾 | 三十法 | deckchair | 图为同类姿势示意 |
| 21 | ssf_xuanchanfu | 玄蝉附 | 三十法 | prone_tiger | 图为后入跪姿，本式为趴伏贴背 |
| 22 | ssf_danxuefengyou | 丹穴凤游 | 三十法 | fold | 图为折腿，无自举腿 |
| 23 | ssf_xuanmingpengzhu | 玄溟鹏翥 | 三十法 | shoulder_holder | 图为托腿，本式为双臂托双腿 |
| 24 | ssf_sanqiugou | 三秋狗 | 三十法 | spider | 图为背对背跪趴、臀贴臀，与本式姿态一致；性别特征弱，手部动作不可见（可判定为不需重画，你定） |
| 25 | stretch-pos | 伸展位 | 现代 | classic | 图为标准男上，双腿分开；本式为并腿 |
| 26 | highwaist-pos | 高腰型 | 现代 | classic | 图为标准男上，无腰臀垫高 |
| 27 | reverse-pos | 反位（女上位） | 现代 | rider | 图为跨坐骑乘，本式为伏卧其上 |

**结论：严格按标记载是 27 张；若第 24 条（三秋狗）判定为不用重画，则是 26 张。**

## 五、命令

```bash
BLENDER="D:/rain/tools/blender/blender-4.5.10-windows-x64/blender.exe"
PY="D:/rain/tools/blender/blender-4.5.10-windows-x64/4.5/python/bin/python.exe"
DIR="D:/rain/龙虾/fangzhongshu/tools/3d"

# 改了 build_scene.py 才重建场景（约 20 s）
"$BLENDER" -b --python "$DIR/build_scene.py" -- --save "$DIR/scene.blend"

# 摆姿 + 渲染（1024x768 预览快，正式出图去掉 --res）
"$BLENDER" -b --python "$DIR/rig_pose.py" -- \
  --blend "$DIR/scene.blend" --json "$DIR/poses3d.json" \
  --out "$DIR/out" [--pose gujing] [--res 1024x768] [--debug] --render

# 矢量 + 渐变（边距已按要求烘焙 1024x768）
"$PY" "$DIR/to_svg.py" --in "$DIR/out/gujing.png" --out "$DIR/out/gujing.svg" --preview "$DIR/out/gujing_preview.png"
```

## 六、边界

- 只改 `D:/rain/龙虾/fangzhongshu/tools/3d/` 下的文件，别碰看板正式文件（`src/`、`docs/`）。
- 全程无界面，别开 GUI。
- 每次渲染 10–20 s（1024×768），改一版看一眼再改。
- 头发和胸部是这一轮的最高优先级，先把这两样做到用户认可，再铺姿势。
