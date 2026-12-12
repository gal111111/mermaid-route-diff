import { chromium } from 'playwright-core';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { once } from 'node:events';
import assert from 'node:assert/strict';

const dir='.tmp/guides';
await mkdir(dir,{recursive:true});
const root=resolve('dist');
const base='/mermaid-route-diff/';
const mime={html:'text/html; charset=utf-8',png:'image/png',mp4:'video/mp4'};
const server=createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost');
    if(!url.pathname.startsWith(base)) throw Error('Unknown path');
    let file=join(root,url.pathname.slice(base.length));
    if((await stat(file)).isDirectory()) file=join(file,'index.html');
    const data=await readFile(file);
    res.writeHead(200,{'Content-Type':mime[file.split('.').pop()],'Content-Length':data.length});
    res.end(data);
  } catch {res.writeHead(404);res.end()}
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try {
  browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true});
  for(const variant of ['guide','zh']) {
    const page=await browser.newPage();
    const errors=[];
    page.setDefaultTimeout(7000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('requestfailed',r=>{if(!r.url().endsWith('.mp4')) errors.push(r.url())});
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    await page.goto(origin+base+variant+'/');
    assert.equal(await page.locator('h1').count(),1);
    assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://gal111111.github.io'+base+variant+'/');
    assert.equal(await page.locator('link[hreflang]').count(),3);
    assert.equal(await page.locator('table tr').count(),4);
    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:880});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if([390,1440].includes(width)) await page.screenshot({path:dir+'/'+variant+'-'+width+'.png',fullPage:true});
    }
    await page.locator('video').evaluate(v=>{v.muted=true;return v.play()});
    await page.waitForFunction(()=>document.querySelector('video').currentTime>.1);
    const media=await page.locator('video').evaluate(v=>{v.pause();return [v.duration,v.videoWidth,v.videoHeight]});
    assert.deepEqual(media,[14,1200,750]);
    assert.ok(await page.locator('nav a[hreflang]').getAttribute('href')===(variant==='zh'?'../guide/':'../zh/'));
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(variant,'four widths and 14s video verified');
  }
} finally {
  await browser?.close();
  server.close();
}
