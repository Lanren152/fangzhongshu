#!/usr/bin/env node
'use strict';
// 由 assets/img/pose3d/*.svg 生成 src/js/pose-images-3d.js（data URI 内联）
// 3D 剪影管线的产物落到 assets/img/pose3d/ 后跑这个脚本，再 node build.js。
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'assets/img/pose3d');
const OUT = path.join(ROOT, 'src/js/pose-images-3d.js');

const files = fs.readdirSync(SRC).filter(f => f.endsWith('.svg')).sort();
if (!files.length) {
  throw new Error('build-pose3d: assets/img/pose3d/ 下没有 SVG');
}

const entries = files.map(f => {
  const id = f.slice(0, -4);
  const b64 = fs.readFileSync(path.join(SRC, f)).toString('base64');
  return '  ' + JSON.stringify(id) + ': ' + JSON.stringify('data:image/svg+xml;base64,' + b64);
});

const js =
  '// 本文件由 scripts/build-pose3d.js 从 assets/img/pose3d/*.svg 生成，勿手改。\n' +
  '// 3D 体位剪影（Blender 剪影 -> potrace -> 渐变 SVG，1024x768）。\n' +
  'window.__POSE_IMAGES_3D__ = {\n' + entries.join(',\n') + '\n};\n';

fs.writeFileSync(OUT, js);
console.log('pose3d:', files.length, 'entries ->', path.relative(ROOT, OUT), Math.round(js.length / 1024) + 'KB');
