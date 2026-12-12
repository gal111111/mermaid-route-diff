import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { marked } from 'marked';
import { JSDOM } from 'jsdom';
import { execFileSync } from 'node:child_process';

const base='https://gal111111.github.io/mermaid-route-diff/';
const source = await readFile('src/main.js','utf8');
const allowedExamples=new Set([...source.matchAll(/{key:'([a-z]+)',title:/g)].flatMap(m=>['en','zh'].map(lang=>'#'+m[1]+'-'+lang)));
const sitePaths = new Set(['guide/','zh/','guide/demo.mp4','zh/demo.mp4']);
for (const file of ['README.md','README.zh.md','CONTRIBUTING.md','docs/intro.md','docs/intro.zh.md','docs/pull-requests.md','docs/cli.md']) {
  test(file+' links resolve and demo keys are known', async ()=>{
    const html = marked.parse(await readFile(file,'utf8'));
    const dom = new JSDOM(html);
    try {
      for(const item of dom.window.document.querySelectorAll('a,img')){
        const href=item.getAttribute('src')??item.getAttribute('href');
        if(href.startsWith(base)){
          const path=href.slice(base.length);
          if (path.startsWith('#')) assert.ok(allowedExamples.has(path),href);
          else assert.ok(sitePaths.has(path),href);
        } else if(href.startsWith('https://')) continue;
        else {
          assert.doesNotMatch(href,/^(\/|[a-z]+:)/i);
          const path=href.split('#')[0];
          if (path) assert.ok((await stat(resolve(dirname(file),path))).isFile(),href);
        }
      }
    } finally {dom.window.close()}
  });
}

for(const lang of ['en','zh']) {
  test(lang+' README command produces the published review', async ()=>{
    const ext=lang==='en'?'':'.zh';
    const source=await readFile('README'+ext+'.md','utf8');
    const command=source.split('\n').find(line=>line.startsWith('node src/cli.js '));
    const args=['src/cli.js','examples/before.mmd','examples/after.mmd','--from','order','--via','review','--to','ship'];
    if(lang==='zh') args.push('--lang','zh');
    assert.equal(command,'node '+args.join(' '));
    const output=execFileSync(process.execPath,args,{encoding:'utf8'});
    assert.equal(output.trimEnd(),(await readFile('docs/example-review'+ext+'.md','utf8')).trimEnd());
    args[2]='examples/fixed.mmd';
    assert.match(execFileSync(process.execPath,[...args,'--fail-on-regression'],{encoding:'utf8'}),
      lang==='zh'?/所有路径都经过所选步骤/:/Every route passes through the selected step/);
  });
}

for (const lang of ['en','zh']) {
  test(lang+' impact example matches the published paths and totals',async ()=>{
    const suffix = lang==='zh'?'.zh':'';
    const readme=await readFile('README'+suffix+'.md','utf8');
    const args=['src/cli.js','examples/impact-before.mmd','examples/impact-after.mmd','--impact'];
    if (lang==='zh') args.push('--lang','zh');
    assert.ok(readme.split('\n').includes('node '+args.join(' ')));
    const output=execFileSync(process.execPath,args,{encoding:'utf8'});
    assert.equal(output,await readFile('docs/impact'+suffix+'.md','utf8'));
  });
}
