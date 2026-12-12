import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { marked } from 'marked';

const base = 'https://gal111111.github.io/mermaid-route-diff/';
const repo = 'https://github.com/gal111111/mermaid-route-diff';
const variants = [
  { path:'guide/', lang:'en', prefix:'', title:'Compare Mermaid flowcharts in Markdown with RouteDiff',
    lead:'Can a new express lane skip review? Trace the path, try a one-line fix, then check your own Mermaid diagrams in a pull request.',
    nav:'中文', caption:'14 seconds · Watch the route change', action:'Open demo', label:'Mermaid flowchart review', alt:'An express order skips review.' },
  { path:'zh/', lang:'zh-Hans', prefix:'-zh', title:'Mermaid 流程图怎么对比？用 RouteDiff 检查必经步骤',
    lead:'加急订单能绕过审核吗？对比两版 Markdown 里的 Mermaid 流程图，找出新路线跳过的步骤，试试只改一行就能完成的修复。',
    nav:'English', caption:'14 秒看懂路线变化', action:'打开示例', label:'Mermaid 流程图评审', alt:'加急路线跳过审核。' },
];

export async function buildGuides() {
  const css = await readFile('src/guide.css','utf8');
  for(const [i,v] of variants.entries()) {
    const url=base+v.path;
    const folder='dist/'+v.path;
    const md=await readFile(i?'docs/intro.zh.md':'docs/intro.md','utf8');
    // Only render the repository's own articles at build time.
    const body=marked.parse(md).replace(/<table>[\s\S]*?<\/table>/g,table=>'<div class="table">'+table+'</div>');
    const cut=body.indexOf('<h2>');
    if (cut<0) throw Error('Missing article sections');
    const links=variants.map(x=>`<link rel="alternate" hreflang="${x.lang}" href="${base+x.path}">`).join('\n');
    const output=`<!doctype html>
<html lang="${v.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; media-src 'self'; base-uri 'none'; form-action 'none'">
<title>${v.title}</title>
<meta name="description" content="${v.lead}">
<link rel="canonical" href="${url}">
${links}
<link rel="alternate" hreflang="x-default" href="${base}guide/">
<meta property="og:type" content="article">
<meta property="og:title" content="${v.title}">
<meta property="og:description" content="${v.lead}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${url}cover.png">
<meta property="og:image:alt" content="${v.alt}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<style>${css}</style>
</head>
<body>
<nav><a class="brand" href="../"><svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#6240df"/><path stroke="white" stroke-width="2.5" fill="none" stroke-linecap="round" d="M7 10h4c6 0 4 12 10 12h4M7 22h4c6 0 4-12 10-12h4"/></svg>RouteDiff</a>
<a hreflang="${variants[1-i].lang}" href="../${variants[1-i].path}">${v.nav}</a><a href="${repo}">GitHub ↗</a></nav>
<main>
<header><span>${v.label}</span>${body.slice(0,cut)}</header>
<figure><video controls playsinline preload="none" poster="cover.png" width="1200" height="750" aria-label="${v.caption}" src="demo.mp4"></video>
<figcaption>${v.caption} <a href="demo.mp4" download>MP4 ↓</a></figcaption></figure>
<article>${body.slice(cut)}</article>
</main>
<footer><a href="${repo}/blob/main/LICENSE">MIT</a> · <a href="https://github.com/gal111111">gal111111</a><a href="../#order-${i?'zh':'en'}">${v.action} →</a></footer>
</body></html>`;
    await mkdir(folder,{recursive:true});
    await writeFile(folder+'index.html',output);
    await copyFile('docs/route-check'+v.prefix+'.png', folder+'cover.png');
    await copyFile('docs/demo'+v.prefix+'.mp4',folder+'demo.mp4');
  }
  const locations=['',...variants.map(v=>v.path)].map(path=>'<url><loc>'+base+path+'</loc></url>');
  await writeFile('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+locations.join('\n')+'\n</urlset>\n');
}
