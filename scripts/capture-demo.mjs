// Run after npm run build. Requires Chrome and FFmpeg with libx264.
// Each scene uses the app's own rendered graph, route checks and interactive controls.
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { mkdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const out = resolve('.tmp/record');
const app = pathToFileURL(resolve('dist/index.html')).href;
const viewport = { width: 1200, height: 750 };
const captions = [
  ['Can express orders skip review?', '加急订单能绕过审核吗？'],
  ['Send express orders through review.', '让加急订单也经过审核。'],
  ['One arrow now skips two steps.', '只加一条箭头，就能跳过两个步骤。'],
  ['Even packing is optional.', '连打包也能跳过。'],
];

function arrange(zh) {
  const $ = selector => document.querySelector(selector);
  const story = document.createElement('article');
  story.id = 'story';
  document.body.append(story);
  function row(name, ...children) {
    const div = document.createElement('div');
    div.className = name;
    div.append(...children);
    story.append(div);
  }
  const description = zh ? 'Mermaid 流程图对比' : 'Mermaid flowchart review';
  const headline = document.createElement('h1');
  const progress = document.createElement('div');
  progress.id = 'progress';
  for (let i=0; i<4; i++) progress.append(document.createElement('i'));
  row('mast', $('.brand'), description, $('#examples'));
  row('headline', headline, progress);
  story.append($('.canvas'), $('.legend'), $('#verdict'));
  row('tools', document.createElement('code'), $('#lost'), $('#fix'));
  row('credit', $('.private'), 'github.com/gal111111/mermaid-route-diff');

  const pointer = document.createElement('div');
  pointer.id = 'pointer';
  pointer.innerHTML = '<svg width="32" height="38" viewBox="0 0 32 38"><path d="M3 3L27 21L17 22L22 33L16 36L11 24L3 31Z" fill="#25233b" stroke="white" stroke-width="2.5" stroke-linejoin="round"/></svg>';
  story.append(pointer);
  const style = document.createElement('style');
  style.textContent = `
    body>:not(#story),.zooms,#pointer{display:none}
    body{background:white}
    #story{padding:21px 50px 17px;height:750px;display:grid;
      grid-template-rows:48px 74px 312px 44px 136px 58px 40px;
      box-shadow:inset 0 6px #ebe7ff}
    #story *{transition:none}
    .mast,.headline,.tools,.credit{display:flex;align-items:center;gap:20px}
    .mast,.credit{color:#575d71;font-weight:530;font-size:19px}
    .brand{font-size:27px;color:#22223b}
    #examples{margin-left:auto;width:242px;font-size:19px;height:43px}
    .headline,.credit{justify-content:space-between}
    .headline h1{font-size:42px;line-height:1.16;white-space:nowrap}
    #progress{display:flex;gap:7px}
    #progress i{width:40px;height:8px;border-radius:5px;background:#e8e5f5}
    #progress i.on{background:#6340de}
    .canvas{border:1px solid #daddf0;border-radius:15px}
    #viewport{padding:0;overflow:hidden}
    #map{width:1050px!important;height:304px}
    #map svg{width:100%;height:100%}
    .legend{font-size:17px;gap:32px;border:0}
    .legend span:before{width:20px}
    #verdict{font-size:23px;gap:14px;padding:13px 24px;align-items:flex-start;border-radius:13px}
    #verdict svg{width:26px;height:26px;margin-top:4px}
    .trace{font-size:21px;gap:15px;line-height:1.3}
    .trace b{font-size:17px;width:76px}
    .tools code{font:18px var(--mono);color:#056642;white-space:pre;margin-right:auto}
    .tools code:before{content:'+ ';font-weight:bold}
    #lost{font-size:17px;margin:0;gap:9px;flex-wrap:nowrap}
    #lost button,#fix{font-size:18px;min-height:37px;padding:3px 15px}
    #fix{background:#623cdb;color:white}
    .credit{border-top:1px solid #e2e4ee;padding-top:10px}
    .private{font-size:18px;border:0;padding:0}
    .private i{width:10px;height:10px}
    #pointer{position:fixed;z-index:5;pointer-events:none}
    #story .cue{outline:4px solid #bba9ff;outline-offset:4px}
  `;
  document.head.append(style);
}

async function capture(browser, language) {
  const zh = language==='zh';
  const page = await browser.newPage({ viewport, offline:true, locale:zh?'zh-CN':'en-US' });
  const frames = [];
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('request', r=>{ if (/^https?:/.test(r.url())) errors.push(r.url()) });
  page.setDefaultTimeout(5000);
  try {
    await page.goto(app+'#order-'+language);
    await page.waitForSelector('#map svg');
    await page.evaluate(arrange,zh);
    const actions = ['#fix','#examples','#lost button[title="pack"]',null];
    for (const [i, target] of actions.entries()) {
      await page.waitForSelector('#map svg');
      assert.equal(await page.inputValue('#examples'), ['0','4','5','5'][i]);
      assert.equal(await page.inputValue('#via'), i===3?'pack':'review');
      assert.equal(await page.locator('#lost button').count(),[1,0,2,2][i]);
      assert.equal(await page.locator('#verdict.ok').count(),i===1?1:0);
      await page.evaluate(async ({i,caption})=>{
        document.querySelector('#story h1').textContent=caption;
        document.querySelectorAll('#progress i').forEach((el,n)=>el.classList.toggle('on',n<=i));
        const source=document.querySelector('#after').value.split('\n');
        document.querySelector('.tools code').textContent=source.find(s=>/^\s*(fast -->|order -->\|)/.test(s)).trim();
        document.querySelector('#pointer').style.display='none';
        document.querySelector('.cue')?.classList.remove('cue');
        document.activeElement?.blur();
        await document.fonts.ready;
        const blocks=document.querySelectorAll('#story,.mast,.headline,.tools,#verdict,.trace');
        for(const el of blocks) {
          if(el.scrollWidth>el.clientWidth+1 || el.scrollHeight>el.clientHeight+1) {
            throw Error('Frame overflow at '+(el.id || el.className));
          }
        }
      },{i,caption:captions[i][Number(zh)]});
      await page.mouse.move(0,0);
      const still = await page.screenshot();
      // Seven half-second beats per scene. Cue the control on the last beat.
      frames.push(...Array(target?6:7).fill(still));
      if (!target) continue;
      const control = page.locator(target);
      await control.evaluate(el=>{
        el.classList.add('cue');
        const box=el.getBoundingClientRect();
        Object.assign(document.querySelector('#pointer').style,{
          display:'block', left:(box.right-15)+'px', top:(box.bottom-10)+'px',
        });
      });
      frames.push(await page.screenshot());
      if (target==='#examples') await control.selectOption('5');
      else await control.click();
    }
    assert.deepEqual(errors,[]);
    return Buffer.concat(frames);
  } finally {
    await page.close();
  }
}

function encode(input, args, path) {
  const result = spawnSync('ffmpeg', [
    '-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','2','-c:v','png','-i','pipe:0',
    ...args, '-an',path,
  ], {input});
  if (result.error) throw result.error;
  if (result.status!==0) throw Error(result.stderr.toString());
}

await mkdir(out,{recursive:true});
const browser = await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true});
try {
  for (const lang of ['en','zh']) {
    const frames = await capture(browser,lang);
    const name = resolve(out,lang==='en'?'demo':'demo-zh');
    const video = '[0:v]fps=24[frames];color=c=0x6240df:s=1200x6:r=24:d=14[bar];'+
      "[frames][bar]overlay=x='-w+w*n/336':y=0:shortest=1";
    encode(frames,['-filter_complex',video,'-c:v','libx264','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart'],name+'.mp4');
    const gif = 'scale=960:600:flags=lanczos,split[x][y];[x]palettegen=max_colors=180[p];[y][p]paletteuse=dither=none';
    encode(frames,['-filter_complex',gif,'-loop','0'],name+'.gif');
    for (const ext of ['.mp4','.gif']) console.log(name+ext, (await stat(name+ext)).size, 'bytes');
  }
} finally {
  await browser.close();
}
