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
  assert.ok(checks>=29);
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
    assert.equal(await shown('#count'),'5');
    await page.screenshot({path:output+'/'+width+'.png',fullPage:true});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+width);
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.top, .bar')].every(el=>el.scrollWidth<=el.clientWidth+1)),'toolbar overflow '+width);
    await click('#links');
    assert.match(await shown('#rows'),/points to/);
    await click('#changes');
    await click('[data-mode=before]');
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
    assert.match(await shown('#verdict'),/新增绕行/);
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.top, .bar')].every(el=>el.scrollWidth<=el.clientWidth+1)),'Chinese toolbar overflow '+width);
    if (width===1440||width===390) await page.screenshot({path:output+'/'+width+'-zh.png',fullPage:true});
    await click('#lang');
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
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('Verified',width,'px offline');
  }
} finally { await browser.close() }
