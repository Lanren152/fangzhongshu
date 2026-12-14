# 3D 体位剪影 · 交接说明

日期：2026-12-14　交接人：主窗口　接手：反重力（agy）

## 一、目标

给《古代房中术》看板补 23 个缺图的体位，最终产出：纯白底、无描边、无五官的双人渐变剪影 SVG。
当前只要求跑通 **猿搏（yuanbo）** 一个姿势，验收标准：两人体形自然、无尖刺、无穿模、取景完整。

## 二、已完成（都在 `D:/rain/龙虾/fangzhongshu/tools/3d/`）

| 项 | 状态 |
| --- | --- |
| Blender 4.5.10 便携版 | `D:/rain/tools/blender/blender-4.5.10-windows-x64/blender.exe`，无界面可用 |
| potrace 1.16 | `D:/rain/tools/potrace/potrace-1.16.win64/potrace.exe` |
| MPFB2 插件 | 已装进 Blender 用户扩展，`bl_ext.user_default.mpfb` |
| `build_scene.py` | 生成一男一女（已剔除 4778 个 HelperGeometry 顶点）、自发光材质（女红 `#ff0000` 男蓝 `#0000ff`）、正交相机 2048×1536、EEVEE Next、Standard 视图、`filter_size=0.01`、纯白世界。产出 `scene.blend` |
| 渲染链路 | 已验证可出干净纯色剪影（见 `out/test_clean.png`） |
| `rig_pose.py` | 自建 17 根骨头 + `ARMATURE_AUTO` 自动权重 + 按目标点摆骨头。**摆姿结果错误，见下** |

## 三、当前卡点

`out/yuanbo.png` 出现大量拖尾尖刺、肢体错位。排查结论：

1. **MPFB 自带骨架（`F.rig`）没有绑定到网格**。网格顶点组是 MakeHuman 内部命名（`spine01`、`Left`、`body`、`HelperGeometry`），与骨架骨骼名（`upperarm01.L` 等）对不上。把 `upperarm01.L` 旋转 45°，出来的是一条细刺（见 `out/rottest.png`）——只有极少数顶点被带动。
2. 自建骨架 + 自动权重能绑定，但 `rig_pose.py` 里 `apply_pose()` 的逐骨设矩阵逻辑有错：子骨骼在父骨骼更新前计算、骨头长度固定但目标点距离随意，累积误差变成尖刺。

## 四、建议的修法（二选一）

**A. 修自建骨架的摆姿数学（推荐）**
- 保留 `rig_pose.py` 的 `build_rig()`（自动权重是好的）
- 重写 `apply_pose()`：按父→子顺序，每设一根骨头后 `bpy.context.view_layer.update()`，再用 `pb.matrix = M`（armature 空间、Y 轴对准方向）设下一根
- 目标点只用方向，不要求命中；或按骨头链固定长度反算关节位置
- 先只摆一只手臂验证，再摆全身

**B. 改用 MPFB 官方骨架**
- 用 MPFB 自带的权重转移算子 `bpy.ops.mpfb.auto_transfer_weights()`（或 `add_corrective_smooth`）给网格补权重
- 再用同样"父→子 + pb.matrix"的方式摆姿势
- 优点：骨头位置是官方算好的，人体比例天然正确

## 五、运行方式

```bash
# 重建场景（只在改了 build_scene.py 时需要）
"D:/rain/tools/blender/blender-4.5.10-windows-x64/blender.exe" -b \
  --python "D:/rain/龙虾/fangzhongshu/tools/3d/build_scene.py" -- \
  --save "D:/rain/龙虾/fangzhongshu/tools/3d/scene.blend"

# 摆姿 + 渲染
"D:/rain/tools/blender/blender-4.5.10-windows-x64/blender.exe" -b \
  --python "D:/rain/龙虾/fangzhongshu/tools/3d/rig_pose.py" -- \
  --blend "D:/rain/龙虾/fangzhongshu/tools/3d/scene.blend" \
  --json  "D:/rain/龙虾/fangzhongshu/tools/3d/poses3d.json" \
  --out   "D:/rain/龙虾/fangzhongshu/tools/3d/out" --render
```

## 六、姿势数据

`poses3d.json` 已有一版猿搏：女方仰躺（头在左）、臀抬、双腿举起；男方在右侧跪姿。
坐标单位是米，`z` 是高度，`x` 是左右；`depth` 是 Y 方向前后偏移（用来避免两具身体在同一个平面互相穿插）。

## 七、边界

- 只改 `D:/rain/龙虾/fangzhongshu/tools/3d/` 下的文件；别碰看板正式文件。
- 全程无界面运行，不要尝试开 GUI。
- 每次渲染 20–60 秒，别连续空跑；改一版看一眼 `out/*.png`。
- 后续步骤（potrace 转 SVG、套渐变、输出 WebP）还没写，等姿势跑通再做。
