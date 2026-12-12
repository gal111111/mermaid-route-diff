import { preview } from './preview.mjs';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { unzipSync, strFromU8 } from 'fflate';
import { bundle } from '../build.mjs';

const htmlFile = resolve(process.argv[2] ?? 'dist/index.html');
const output = resolve(process.argv[3] ?? '.tmp/browser');
await mkdir(output, {recursive:true});
const parser = await bundle('test/parse-runner.mjs');
const browser = await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true});
try {
  const harness = await browser.newPage({ offline:true });
  await harness.addScriptTag({content:parser.outputFiles[0].text});
  const checks = await harness.evaluate(()=>window.parserChecks);
  assert.ok(checks>=33);
  console.log(checks, 'browser parser checks passed');
  await harness.close();
  for (const width of [1440,390,768,320]) {
    const page=await browser.newPage({viewport:{width,height:width===1440?1040:890},offline:true,locale:'en-US'});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
    page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}});
    page.on('request',r=>{if (/^https?:/.test(r.url())) errors.push('Unexpected external resource')});
    // Exercise copy without changing the tester's system clipboard.
    await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
      writeText: async text=>{window.testClipboard=text}
    }}));
    page.on('dialog',d=>d.accept());
    await page.goto(pathToFileURL(htmlFile).href);
    const wait = ()=>page.waitForSelector('#map svg');
    await wait();
    const shown = async id=>page.locator(id).innerText();
    const click = id=>page.locator(id).click();
    const download = async id=>{
      const [file] = await Promise.all([page.waitForEvent('download'), click(id)]);
      return readFile(await file.path());
    };
    assert.match(await shown('#verdict'),/New bypass/);
    assert.match(await shown('#verdict'),/Order placed → Express → Pack → Ship/);
    assert.match(await shown('#verdict'),/Order placed → Review → Pack → Ship/);
    assert.equal(await page.locator('#lost button').count(),1);
    assert.equal(await shown('#count'),'5');
    await page.screenshot({path:output+'/'+width+'.png',fullPage:true});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+width);
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.top, .bar')].every(el=>el.scrollWidth<=el.clientWidth+1)),'toolbar overflow '+width);
    if (width===1440) {
      await preview(page,output+'/route-check.png','en');
      await preview(page,output+'/route-check-zh.png','zh');
    }
    await click('#links');
    assert.match(await shown('#rows'),/points to/);
    await click('#changes');
    await click('[data-mode=before]');
    assert.equal(await page.locator('.trace.active').getAttribute('data-version'),'before');
    assert.doesNotMatch(await page.locator('#map svg').textContent(),/Express/);
    await click('[data-mode=after]');
    assert.doesNotMatch(await page.locator('#map svg').textContent(),/On hold/);
    await click('[data-mode=diff]');
    const size=await shown('#fit');
    await click('#plus');
    assert.notEqual(size,await shown('#fit'));
    await click('#fit');
    assert.equal(size,await shown('#fit'));
    await click('#lang');
    await wait();
    assert.match(await shown('#verdict'),/新增绕行/);
    assert.match(await shown('#verdict'),/下单 → 加急 → 打包 → 发货/);

    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.top, .bar')].every(el=>el.scrollWidth<=el.clientWidth+1)),'Chinese toolbar overflow '+width);
    if (width===1440||width===390) await page.screenshot({path:output+'/'+width+'-zh.png',fullPage:true});
    await click('#share');
    assert.equal(await page.evaluate(()=>window.testClipboard),'https://gal111111.github.io/mermaid-route-diff/#order-zh');
    await click('#lang');
    await wait();
    await click('#fix');
    await wait();
    assert.match(await shown('#verdict'),/Required on every route/);
    assert.equal(await page.locator('#lost button').count(),0);
    assert.match(await page.inputValue('#after'),/fast --> review/);
    await click('#fix');
    await wait();
    assert.match(await shown('#verdict'),/New bypass/);
    if (width===1440) {
      const svg=await download('#svg');
      assert.ok(await page.evaluate(s=>!new DOMParser().parseFromString(s,'image/svg+xml').querySelector('parsererror'),svg.toString()));
      const md=await download('#md');
      assert.match(md.toString(),/New bypass/);
      const zip=unzipSync(await download('#bundle'));
      assert.deepEqual(Object.keys(zip).sort(),['after.mmd','before.mmd','diagram.svg','review.md']);
      assert.equal(strFromU8(zip['review.md']), md.toString());
      assert.equal(strFromU8(zip['diagram.svg']),svg.toString());
      await click('#credits');
      assert.match(await shown('#details'),/Knut Sveidqvist/);
      await click('#close');
      await click('#copy');
      await page.waitForFunction(()=>!document.querySelector('#toast').hidden || document.querySelector('dialog').open);
      assert.equal(await page.evaluate(()=>window.testClipboard),md.toString());
    }
    await click('#swap');
    await wait();
    assert.match(await shown('#verdict'),/restored/);
    await page.selectOption('#examples','2');
    await wait();
    assert.match(await shown('#verdict'),/unreachable/);
    await page.selectOption('#examples','3');
    await wait();
    assert.equal(await shown('#count'),'0');
    await page.fill('#after','flowchart LR\nA -->');
    assert.ok(await page.locator('#share').isDisabled());
    assert.ok(await page.locator('#fix').isHidden());
    assert.ok(await page.locator('#copy').isDisabled());
    assert.ok(await page.locator('#verdict').isHidden());
    await click('#run');
    await page.waitForSelector('#err1:not(:empty)');
    await page.fill('#after','flowchart LR\nA --> C');
    await page.locator('#after').press('Control+Enter');
    await wait();
    assert.match(await shown('#verdict'),/New bypass/);
    await page.selectOption('#via','A');
    assert.match(await shown('#verdict'),/different nodes/);
    await page.selectOption('#examples','0');
    await wait();
    await page.selectOption('#via','pack');
    assert.match(await shown('#verdict'),/Required on every/);
    await page.fill('#after', (await page.inputValue('#after'))+'\n%% test edit');
    await click('#run');
    await wait();
    assert.equal(await page.inputValue('#via'),'pack');
    await click('#load1');
    await page.locator('#picker').setInputFiles({name:'sample.mmd',mimeType:'text/plain',
      buffer:Buffer.from('graph LR; order --> ship; ship --> order; order --> order')});
    await page.waitForSelector('#notice');
    await click('#run');
    await wait();
    assert.match(await shown('#verdict'),/New bypass/);
    assert.ok(await page.locator('#share').isDisabled());
    const demoUrl = pathToFileURL(htmlFile).href+'?unrelated=local-note#shortcut-zh';
    await page.goto(demoUrl);
    await wait();
    assert.match(await shown('#verdict'),/新增绕行/);
    assert.equal(await page.locator('#lost button').count(),2);
    assert.equal(await shown('#count'),'1');
    await click('#lost button[title=pack]');
    assert.match(await shown('#verdict'),/跳过“打包”/);
    assert.equal(await page.inputValue('#via'),'pack');
    await click('#share');
    assert.equal(await page.evaluate(()=>window.testClipboard),'https://gal111111.github.io/mermaid-route-diff/#shortcut-zh');
    const raw=await page.inputValue('#after');
    await page.fill('#after',['# Private text','```mermaid',raw,'```','More notes'].join('\n'));
    await click('#run');
    await wait();
    assert.ok(await page.locator('#share').isDisabled());
    assert.ok(await page.locator('#fix').isHidden());
    if (width===1440) {
      const exported = unzipSync(await download('#bundle'));
      assert.equal(strFromU8(exported['after.mmd']),raw);
      for (const bytes of Object.values(exported)) assert.doesNotMatch(strFromU8(bytes), /Private text|More notes/);
    }
    await click('#lang');
    assert.match(await page.inputValue('#after'),/Private text/);
    await page.evaluate(()=>location.hash='release-en');
    await page.waitForFunction(()=>document.querySelector('#examples').value==='1');
    await wait();
    assert.match(await shown('#verdict'),/restored/);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('Verified',width,'px offline');
  }
} finally { await browser.close() }
