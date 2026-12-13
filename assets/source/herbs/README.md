# 药材图生成源文件

7 张 AI 辅助木刻风线描原图，白底黑线，1664×2496。成品已处理成透明蒙版，放在 `assets/img/art/`。

| 源文件 | 成品 | 对应内容 |
|---|---|---|
| `dihuang-a.jpg` | `art-dihuang-gen.webp` | 地黄 |
| `guizhi.jpg` | `art-guizhi-gen.webp` | 桂枝 |
| `lujiao-a.jpg` | `art-lujiao-gen.webp` | 鹿角 |
| `lurong.jpg` | `art-lurong-gen.webp` | 鹿茸 |
| `mailuan.jpg` | `art-mailuan-gen.webp` | 鸡卵清酒 |
| `shayuanzi.jpg` | `art-shayuanzi-gen.webp` | 沙苑蒺藜 |
| `suoyang-b.jpg` | `art-suoyang-gen.webp` | 锁阳 |

处理链：灰度 → 自动对比度 → `alpha = 255 - gray` → 去白底 → 裁 alpha 边界 → 2:3 画布 640×960 → WebP q90。只保留 alpha 形状，颜色由页面 CSS 蒙版统一染色。

生成工具/模型：待补。提示词见 `docs/prompts/药材图生图提示词.md` 与 `docs/prompts/药材图生图提示词-10条.md`。

许可：AI 辅助生成，随项目以 CC BY-SA 4.0 使用。
