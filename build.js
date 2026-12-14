const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const b64 = f => fs.readFileSync(path.join(ROOT, f)).toString('base64');

let css = read('src/css/main.css');
css = css.replace(/url\("(\.\.\/assets\/img\/art\/[^"]+)"\)/g, (m, p) => {
  const file = p.replace('../', '');
  const ext = path.extname(file).slice(1).toLowerCase();
  const mime = ext === 'png' ? 'png' : (ext === 'svg' ? 'svg+xml' : 'webp');
  return 'url("data:image/' + mime + ';base64,' + b64(file) + '")';
});

let html = read('src/index.html');
html = html.replace('<link rel="stylesheet" href="css/main.css">', () => '<style>' + css + '</style>');

const localPath = path.join(ROOT, 'src/js/pose-images.local.js');
const hasLocal = fs.existsSync(localPath);
const parts = [];
if (hasLocal) parts.push(read('src/js/pose-images.local.js'));
parts.push(read('src/js/pose-images.js'));
// 3D 体位剪影（data URI 内联），放在基础图之后、app.js 之前，local 仍可覆盖
const pose3dPath = path.join(ROOT, 'src/js/pose-images-3d.js');
if (fs.existsSync(pose3dPath)) parts.push(read('src/js/pose-images-3d.js'));
parts.push(read('src/js/app.js'));
// 内联前先做一次语法检查：合并后的脚本必须能通过 JS 解析器，否则整页脚本会一起失效
try {
  new Function(parts.join('\n'));
} catch (e) {
  throw new Error('build: 内联脚本语法错误 - ' + e.message);
}
html = html.replace(
  /<script src="js\/pose-images\.js"><\/script>\s*<script src="js\/pose-images\.local\.js"><\/script>\s*(?:<script src="js\/pose-images-3d\.js"><\/script>\s*)?<script src="js\/app\.js"><\/script>/,
  () => '<script>\n' + parts.join('\n') + '\n</script>'
);

if (/<script src="js\/pose-images/.test(html) || /<script src="js\/app\.js"/.test(html)) {
  throw new Error('build: 体位图脚本没有被内联，检查 src/index.html 里的 script 标签顺序与 build.js 的正则');
}

fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'dist/index.html'), html);
console.log('built dist/index.html:', html.length, 'chars, local poses included:', hasLocal);
