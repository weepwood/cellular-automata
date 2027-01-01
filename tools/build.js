'use strict';

// 只复制站点运行所需的文件。直接打开源目录的 index.html 不需要打包。
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
function build(target,sha) {
  if (!/^[0-9a-f]{40}$/i.test(sha)) throw Error('Invalid commit ID');
  if (fs.existsSync(target) && fs.readdirSync(target).length) {
    throw Error('请选择空的输出目录，避免混入上一版文件。');
  }
  fs.mkdirSync(target, { recursive: true });
  for (const page of ['index.html','mathverse.html','mathverse-plan.html']) {
    const html=fs.readFileSync(path.join(root,page),'utf8');
    for (const [,asset] of html.matchAll(/(?:href|src)="((?:src|styles|docs)\/[\w./-]+)"/g)) {
      fs.mkdirSync(path.dirname(path.join(target,asset)),{recursive:true});
      fs.copyFileSync(path.join(root,asset),path.join(target,asset));
    }
    fs.writeFileSync(path.join(target,page),html.replace('<head>', '<head>\n  <meta name="build-commit" content="' + sha + '">'));
  }
  fs.writeFileSync(path.join(target, 'version.json'), JSON.stringify({ commit: sha }) + '\n');
}

if(require.main===module){
  const target = path.resolve(process.argv[2] || path.join(root, 'dist'));
  const sha = process.env.COMMIT_REF || process.env.GITHUB_SHA ||
    execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  build(target,sha);
  console.log('Static preview:', target, sha);
}
module.exports=build;
