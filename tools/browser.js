'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { pathToFileURL } = require('node:url');
const engine = process.env.BROWSER || 'chromium';
const browser = require('playwright-core')[engine];
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));

async function test(page, url) {
  if(process.env.MUSEUM_ONLY==='1')return require('./museum-flows')(page,url);
  if(process.argv[3]){
    const single=pathToFileURL(path.resolve(process.argv[3]));
    single.hash='mathverse/cube';
    await page.goto(single.href);
    const museum=page.frameLocator('#museum-frame');
    await museum.locator('h1').filter({hasText:'高维空间投影'}).waitFor();
    assert.equal(await museum.locator('#planner').count(),0);
    await museum.locator('#lab').click();
    await page.waitForSelector('#museum-window',{state:'hidden'});
    await page.click('#open-lab');
    await page.click('#lab-challenge');
    assert.equal(await page.locator('#challenge-tabs button').count(),6);
    await page.click('#challenge-close');
    console.log('PASS offline single file, embedded museum and challenges');
  }
  await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
  await page.waitForFunction(() => !!window.app);
  await page.goto(url);
  await page.waitForSelector('#explore[open]');
  assert.equal(await page.locator('[data-entry]').count(),await page.evaluate(()=>CA.catalog.labOrder.length+1+MV.halls.length));
  await page.fill('#find-any','元胞棋盘');
  await page.click('[data-entry="grid"]');
  await page.evaluate(()=>{location.hash='grid';});
  if (fs.existsSync(path.join(root, 'version.json'))) {
    const { commit } = await (await page.request.get(url + '/version.json')).json();
    assert.match(commit, /^[a-f0-9]{40}$/);
    assert.equal(await page.locator('meta[name="build-commit"]').getAttribute('content'), commit);
    if (process.env.GITHUB_SHA) assert.equal(commit, process.env.GITHUB_SHA);
  }
  assert.equal(await page.locator('#rule-select option').count(),await page.evaluate(()=>CA.RuleRegistry.all().length));
  assert.equal(await page.locator('#template-select').count(),0);
  await page.click('#patterns-toggle');
  assert.equal(await page.locator('[data-pattern]').count(),await page.evaluate(()=>CA.Templates.length));
  await page.click('[data-pattern="b:glider"]');
  await page.click('#btn-step');
  assert.equal(await page.textContent('#stat-pop'), '5');
  assert.equal(await page.textContent('#stat-gen'), '1');
  console.log('PASS file + HTTP, glider placement and single step');
  await require('./flows')(page);
  await require('./advanced-flows')(page);
  await require('./interaction-flows')(page);
  await require('./spatial-flows')(page);
  await require('./study-flows')(page);
  await require('./flock-flows')(page);
  await require('./growth-flows')(page);
  await require('./texture-flows')(page);
  await require('./plane-flows')(page);
  await require('./nature-flows')(page);
  await require('./orbit-flows')(page);
  await require('./kinetic-flows')(page);
  await require('./chaos-flows')(page);
  await require('./challenge-flows')(page,url);
  await require('./atlas-flows')(page,url);
  await require('./witness-flows')(page,url);
  await require('./museum-flows')(page,url);
}

async function main() {
  const profile = fs.mkdtempSync(path.join(process.env.AI_BROWSER_PROFILE_ROOT || os.tmpdir(), 'ca-e2e-'));
  const server = http.createServer((req, res) => {
    const url = req.url === '/' ? '/index.html' : req.url.split('?')[0];
    const file = path.resolve(root, '.' + url);
    if (!/^\/(index\.html|mathverse(?:-plan)?\.html|version\.json|(?:styles|src)\/[\w./-]+)$/.test(url) ||
        !file.startsWith(root + path.sep) || !fs.statSync(file, {throwIfNoEntry:false})?.isFile()) {
      res.writeHead(404).end();
      return;
    }
    const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json' };
    res.setHeader('Content-Type', mime[path.extname(file)] + '; charset=utf-8');
    fs.createReadStream(file).pipe(res);
  });
  let context, instance;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    process.env.TMPDIR = profile;
    instance = await browser.launch({ headless: true, executablePath: process.env.BROWSER_PATH });
    context = await instance.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', err => { console.error(err); errors.push(err.message); });
    page.on('requestfailed', req => errors.push(req.url()));
    page.setDefaultTimeout(6000);
    console.log(engine, context.browser()?.version());
    await test(page, 'http://127.0.0.1:' + server.address().port);
    assert.deepEqual(errors, []);
  } finally {
    if (context) await context.close();
    if (instance) await instance.close();
    server.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
