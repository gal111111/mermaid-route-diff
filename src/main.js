import { zipSync, strToU8 } from 'fflate';
import { parseFlow, diagramText, listDiagrams } from './parse.js';
import { compare, checkRoute } from './compare.js';
import { report, changes } from './report.js';
import { diagram } from './diagram.js';
import beforeSource from '../examples/before.mmd';
import afterSource from '../examples/after.mmd';
import fixedSource from '../examples/fixed.mmd';
import shortcutSource from '../examples/shortcut.mmd';
import ordersBefore from '../examples/orders-before.md';
import ordersAfter from '../examples/orders-after.md';
import { lostRequirements } from './required.js';

const $ = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const inputs = [$('before'), $('after')];
const pickers = [$('block0'), $('block1')];
const selectors = [$('from'), $('via'), $('to')];
const translations = {
  share: ['Copy demo link', '复制示例链接'], shared: ['Demo link copied', '已复制示例链接'],
  demoOnly: ['Shares the built-in example with its default selections only.', '仅分享内置示例及默认选项。'],
  tryFix: ['Try a fix', '试试修复'], undoFix: ['Undo fix', '撤销修复'],
  allLost: ['Newly skippable steps', '现在可以跳过的步骤'],
  private: ['Runs locally', '本地运行'], help: ['Guide', '指南'], star: ['Star on GitHub', 'GitHub 加星'],
  title: ['Compare Mermaid flowcharts', '对比 Mermaid 流程图'],
  sub: ['See which steps a new route skips. Paste Mermaid or Markdown to compare.', '粘贴 Mermaid 或 Markdown，找出新路线绕过的所有必经步骤。'],
  example: ['Example', '示例'], source: ['Mermaid source', 'Mermaid 源码'], swap: ['Swap', '交换'],
  before: ['Before', '修改前'], after: ['After', '修改后'], open: ['Open file', '打开文件'],
  beforeBlock: ['Diagram before', '修改前的流程图'], afterBlock: ['Diagram after', '修改后的流程图'],
  selectBlock: ['Choose a diagram', '请选择流程图'],
  pickBlock: ['Choose a diagram in each file with multiple Mermaid blocks.', '文档中有多个 Mermaid 代码块，请选择要对比的流程图。'],
  run: ['Compare diagrams', '对比流程图'], diff: ['Overlay', '叠加对比'], added: ['Added', '新增'],
  removed: ['Removed', '删除'], changed: ['Changed', '修改'], bypass: ['Bypass path', '绕行路径'],
  check: ['Required step check', '必经步骤检查'], from: ['Start', '起点'], via: ['Required step', '必经步骤'],
  to: ['Destination', '终点'], note: ['Checks arrow direction only. Conditions on arrows are not evaluated.', '只检查箭头方向，不判断连线上的条件是否成立。'],
  list: ['Changes', '变更'], links: ['All connections', '全部连线'], copy: ['Copy PR review', '复制审查报告'],
  footer: ['Built with Mermaid · Files and diagrams stay on this device.', '基于 Mermaid 构建 · 图表与文件只在本机处理。'],
  credits: ['Open-source licenses', '开源许可'], copied: ['Review copied', '已复制审查报告'],
  dirty: ['Source changed. Compare again to refresh.', '源码已修改，请重新对比。'],
  error: ['Check the highlighted source below or beside the preview.', '请检查标有错误的源码。'],
  comparing: ['Comparing…', '对比中…'], pick: ['Select a node', '选择节点'],
  invalid: ['Choose three different nodes', '请选择三个不同的节点'],
  missing: ['A route endpoint is missing', '缺少起点或终点'],
  unreachable: ['Destination unreachable', '终点不可达'],
  required: ['Required on every route', '所有路径都经过此步骤'],
  restored: ['Required step restored', '已恢复必经步骤'],
  new: ['New bypass', '新增绕行路径'], existing: ['Existing bypass', '原有绕行路径'],
  unverified: ['Bypass in the new diagram', '修改后可绕行'],
  nochange: ['No changes to nodes or arrows.', '节点和箭头均无变化。'],
  noedges: ['No directed arrows.', '没有有向连线。'],
  lost: ['No directed path between the selected endpoints.', '所选起点与终点之间没有有向路径。'],
  custom: ['Custom diagrams', '自定义流程图'], tooLarge: ['File exceeds 72 KB.', '文件超过 72 KB。'],
  unreadable: ['Select a UTF-8 text file.', '请选择 UTF-8 文本文件。'],
  saveSvg: ['Download the visible SVG', '下载当前 SVG'],
  saveZip: ['Download both diagrams, SVG and report', '下载两份源码、SVG 和报告'],
  minus: ['Zoom out', '缩小'], plus: ['Zoom in', '放大'], fit: ['Fit to view', '适应画面'],
  starting: ['Paste one Mermaid flowchart per side, or open two UTF-8 files. For Markdown with multiple diagrams, select a top-level Mermaid block by section and line on each side. Click Compare diagrams or use Ctrl / ⌘ + Enter. Keep IDs stable across edits. Try a fix redirects Express through Review. Copy demo link shares the built-in example with its default selections only.\n\nChoose a start, a required step and a destination. Purple highlights a shortest bypass. The overlay combines added and removed arrows. Only arrows present in each individual version are used to check its routes.\n\nUse directed arrows such as --> or <-->. Each selected graph accepts 100 nodes and 200 arrows. Each file is limited to 24,000 UTF-16 units including Markdown. Omit subgraphs, HTML, click actions and configuration. Layout, styling and arrow line weights are ignored. Long labels are abbreviated on the map. See All connections for complete names and directions.\n\nZIP includes both diagram sources without surrounding Markdown, the visible diagram and the Markdown report. Review the contents before sharing.',
  '粘贴两份 Mermaid 流程图，或打开两个 UTF-8 文件。如果 Markdown 有多张图，按章节和行号分别选择顶层 Mermaid 代码块。点击“对比流程图”或按 Ctrl / ⌘ + Enter。同一节点在两个版本中应使用相同 ID。点击“试试修复”，让加急订单也经过审核。复制示例链接只会分享内置示例及默认选项。\n\n选择起点、必经步骤和终点。紫色高亮一条最短绕行路径。叠加图同时展示新增和删除的连线，路径判断只使用各自版本中实际存在的箭头。\n\n请使用 --> 或 <--> 等有向箭头。每张选中的图最多 100 个节点、200 条有向边。每份文件含 Markdown 全文最多 24,000 个 UTF-16 单元。请移除子图、HTML、点击动作和配置指令。比较时忽略布局、样式与箭头线宽。图中的长标签会缩短，“全部连线”可查看完整名称和方向。\n\nZIP 包含两份流程图源码（不含代码块外的文字）、当前 SVG 和 Markdown 报告，请核对后再分享。'],
};

const paths = {
  share: 'M9 15l6-6M11 6l2-2a5 5 0 0 1 7 7l-3 3M13 18l-2 2a5 5 0 0 1-7-7l3-3',
  star: 'M12 2 15 8.4 22 9.4 17 14.4 18.2 21.4 12 18 5.8 21.4 7 14.4 2 9.4 9 8.4Z',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3Q12 12 12 14M12 17h.01',
  code: 'm7 7-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
  swap: 'M7 20V4L3 8M17 4v16l4-4',
  upload: 'M12 16V3M7 8l5-5 5 5M4 15v5h16v-5',
  download: 'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
  box: 'M3 8h18v13H3zM2 3h20v5H2zM10 12h4',
  diff: 'M3 6h7M6.5 2.5v7M14 18h7M3 18h4q4 0 5-6t5-6h4',
  route: 'M7 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M22 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M4.5 14.5V9q0-3 3-3h3M19.5 9.5V15q0 3-3 3H12M9 12l3-3 3 3-3 3z',
  minus:'M5 12h14', plus:'M5 12h14M12 5v14', close:'M5 5l14 14M19 5 5 19',
  copy: 'M9 9h12v12H9zM15 6V3H3v12h3',
  warn:'M12 3 1.5 21h21L12 3ZM12 9v5M12 17h.01',
  ok:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 7-7',
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('class','icon');
  svg.setAttribute('aria-hidden','true');
  const path = document.createElementNS(svg.namespaceURI,'path');
  for (const [key,value] of Object.entries({d:paths[name],stroke:'currentColor','stroke-width':1.85,
    'stroke-linecap':'round','stroke-linejoin':'round',fill:'none'})) path.setAttribute(key,value);
  svg.append(path);
  return svg;
}

const samples = [
  {key:'order',title:['Order fulfillment','订单履约'], sources:[beforeSource, afterSource], selection:['order','review','ship']},
  {key:'release',title:['Release pipeline','发布流程'], sources:[
    'flowchart LR\n  pr[Pull request] --> test[Tests]\n  test --> deploy[Deploy]\n  pr --> deploy',
    'flowchart LR\n  pr[Pull request] --> test[CI tests]\n  test --> deploy[Deploy]'
  ],selection:['pr','test','deploy']},
  {key:'refund',title:['Refund · 中文','退款流程'], sources:[
    'flowchart TD\n  A[申请退款] --> B{客服复核}\n  B -->|通过| C[原路退款]\n  B -->|补件| A',
    'flowchart TD\n  A[申请退款] --> B{客服复核}\n  B -->|通过| D[财务确认]\n  B -->|补件| A\n  C[原路退款]'
  ],selection:['A','B','C']},
  {key:'reorder',title:['Reordered lines','仅调整行序'], sources:[
    'graph LR\n  A[Plan] --> B[Draft]\n  B --> C[Publish]',
    'flowchart TD\n  B[Draft] --> C[Publish]\n  A[Plan] --> B'
  ],selection:['A','B','C']},
  {key:'fixed',title:['Order · fixed','订单修复后'],sources:[beforeSource, fixedSource],selection:['order','review','ship']},
  {key:'shortcut',title:['One new arrow','新增一条直连'],sources:[beforeSource, shortcutSource],selection:['order','review','ship']},
  {key:'markdown',title:['Markdown','多图文档'],sources:[ordersBefore,ordersAfter],blocks:[2,1],selection:['order','review','ship']},
];
const exampleUrl = 'https://gal111111.github.io/mermaid-route-diff/';
const sampleLabels = {
  'Order placed':'下单', Review:'审核', Approved:'通过', Flagged:'待查', 'On hold':'暂缓',
  Pack:'打包', Ship:'发货', Express:'加急', 'Quick dispatch':'快速发货',
  'Pull request':'合并请求', 'CI tests':'自动化测试', Tests:'测试', Deploy:'部署',
  Plan:'计划', Draft:'起草', Publish:'发布',
  'Return request':'申请退货', Refund:'退款',
};
function sampleSource(source) {
  if (lang !== 'zh') return source;
  return source.replace('# Store workflows','# 商店流程').replace('## Returns','## 退货')
    .replace('## Order fulfillment','## 订单履约').replace(/([\[{|])([^\]{}|\n]+)([\]}|])/g,
    (match,open,label,close)=>open+(Object.hasOwn(sampleLabels,label)?sampleLabels[label]:label)+close);
}
let lang = navigator.language.startsWith('zh') ? 'zh' : 'en';
let mode = 'diff', tab = 'changes', sample = 0, state = null, revision = 0, zoom = 1;
let notice = '', toastTimer, fileTarget, previousSelection;
const t = key => translations[key][Number(lang === 'zh')];
const mobile = matchMedia('(max-width: 760px)');
const display = (g,id) => g.nodes.find(n=>n.id===id)?.label || id;

const readBlocks = () => pickers.map(p=>p.value ? Number(p.value) : undefined);
const missingBlock = () => pickers.find(p=>!p.parentElement.hidden && !p.value);
function showBlock(i) {
  const line = pickers[i].selectedOptions[0]?.dataset.line;
  const el = inputs[i];
  if (line) el.scrollTop = (Number(line)-2) * parseFloat(getComputedStyle(el).lineHeight);
}
function updatePicker(i, wanted) {
  const picker = pickers[i];
  let diagrams = [];
  // While typing, an unfinished fence is normal. Compare reports the error.
  try { diagrams = listDiagrams(inputs[i].value); } catch {}
  picker.replaceChildren();
  picker.parentElement.hidden = diagrams.length < 2;
  if (diagrams.length < 2) return;
  const options = diagrams.map(({number,heading,line})=>{
    const title = heading.length > 60 ? heading.slice(0,59)+'…' : heading;
    const option = new Option(['#'+number, title, 'L'+line].filter(Boolean).join(' · '), number);
    option.dataset.line = line;
    return option;
  });
  picker.replaceChildren(new Option(t('selectBlock'),''), ...options);
  if (wanted && wanted <= diagrams.length) picker.value = String(wanted);
  showBlock(i);
}

function translate(blocks=readBlocks()) {
  $('toast').hidden = true;
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en';
  $('lang').textContent = lang === 'en' ? '中文' : 'English';
  for (const el of all('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of all('[data-icon]')) {
    el.querySelector('svg')?.remove();
    el.prepend(icon(el.dataset.icon));
  }
  for (const [id,key] of Object.entries({minus:'minus',plus:'plus',fit:'fit',svg:'saveSvg',bundle:'saveZip',help:'help'})) {
    $(id).title = t(key);
    $(id).setAttribute('aria-label', t(key));
  }
  $('examples').setAttribute('aria-label',t('example'));
  $('share').title = t('demoOnly');
  $('examples').replaceChildren(...samples.map((s,i)=>new Option(s.title[Number(lang==='zh')],i)));
  if (sample < 0) $('examples').add(new Option(t('custom'), -1));
  $('examples').value = sample;
  pickers.forEach((_,i)=>updatePicker(i, blocks[i]));
  if (state) {
    state.lang = lang;
    fillSelectors(state.selection);
    refresh();
  } else if (notice) reset(notice);
}

function reset(reason) {
  state = null;
  $('toast').hidden = true;
  notice = reason;
  $('notice').hidden = false;
  $('notice').textContent = t(reason);
  $('map').replaceChildren();
  $('rows').replaceChildren();
  $('count').textContent = '–';
  $('verdict').hidden = true;
  $('lost').hidden = $('fix').hidden = true;
  $('share').disabled = true;
  for (const el of [...selectors, ...all('#modes button, .zooms button, #md, #bundle, #svg, #copy')]) el.disabled = true;
  for (const select of selectors) select.replaceChildren();
}

function modified() {
  if (state) previousSelection = state.selection;
  ++revision;
  sample = -1;
  if (!$('examples').querySelector('[value="-1"]')) $('examples').add(new Option(t('custom'), -1));
  $('examples').value = '-1';
  inputs.forEach((input,i) => {
    input.removeAttribute('aria-invalid');
    $('err'+i).textContent = '';
  });
  reset(missingBlock() ? 'pickBlock' : 'dirty');
}

async function run(wanted) {
  const seq = ++revision;
  const missing = missingBlock();
  if (missing) {
    reset('pickBlock');
    missing.focus();
    return;
  }
  const blocks = readBlocks();
  const texts = inputs.map(el=>el.value);
  reset('comparing');
  const results = await Promise.allSettled(texts.map((text,i)=>parseFlow(text, blocks[i])));
  if (seq !== revision) return;
  results.forEach((result,i) => {
    const bad = result.status === 'rejected';
    inputs[i].setAttribute('aria-invalid',String(bad));
    $('err'+i).textContent = bad ? result.reason.message : '';
  });
  if (results.some(r=>r.status==='rejected')) {
    reset('error');
    inputs[results.findIndex(r=>r.status==='rejected')].focus();
    return;
  }
  const [before,after] = results.map(r=>r.value);
  state = {before,after,lang,blocks,texts:texts.map((text,i)=>diagramText(text, blocks[i])),diff:compare(before,after)};
  fillSelectors(wanted);
  $('notice').hidden = true;
  $('verdict').hidden = false;
  for (const el of [...selectors, ...all('#modes button, .zooms button, #md, #bundle, #svg, #copy')]) el.disabled = false;
  zoom = 1;
  refresh();
}

function fillSelectors(wanted) {
  const {before,after} = state;
  const ids = new Map([...before.nodes,...after.nodes].map(n=>[n.id,n.label]));
  const graph = before.nodes.length >= 3 ? before : after;
  const a = graph.nodes.find(n=>!graph.edges.some(e=>e.to===n.id))?.id ?? graph.nodes[0].id;
  // Prefer the first reachable sink, following the author's arrow order.
  const queue = [a], seen = new Set(queue);
  let c;
  for (const node of queue) {
    const outgoing = graph.edges.filter(e=>e.from===node);
    if (node !== a && outgoing.length === 0) { c = node; break; }
    for (const {to} of outgoing) if (!seen.has(to)) { seen.add(to); queue.push(to); }
  }
  c ??= graph.nodes.at(-1).id;
  const b = graph.nodes.find(n=>n.id!==a&&n.id!==c)?.id;
  const defaults = [a,b,c];
  selectors.forEach((el,i)=>{
    const options = [...ids].map(([id,label])=>{
      const duplicate = [...ids.values()].filter(value=>value===label).length>1;
      const option = new Option(duplicate ? label+' · '+id : label, id);
      option.title = id;
      return option;
    });
    el.replaceChildren(new Option(t('pick'),''), ...options);
    el.value = wanted && (ids.has(wanted[i]) || wanted[i]==='') ? wanted[i] : defaults[i] || '';
  });
}

function refresh() {
  if (!state) return;
  state.selection = selectors.map(s=>s.value);
  state.checks = [state.before,state.after].map(g=>checkRoute(g,...state.selection));
  const [old,next] = state.checks;
  const via = state.after.nodes.find(n=>n.id===state.selection[1])?.label ??
    display(state.before,state.selection[1]) ?? '';
  let title = t(next.status);

  if (next.status === 'bypass') {
    const lead = old.status==='required' ? 'new' : old.status==='bypass' ? 'existing' : 'unverified';
    title = t(lead) + (lang==='zh' ? ' · 跳过“'+via+'”' : ' · Skips '+via);
  }
  if (next.status === 'required' && old.status === 'bypass') title = t('restored');
  const verdict = $('verdict');
  verdict.className = next.status==='required'?'ok':next.status==='invalid'?'':'warn';
  verdict.querySelector('svg')?.remove();
  verdict.prepend(icon(verdict.className==='ok'?'ok':verdict.className==='warn'?'warn':'help'));
  verdict.querySelector('strong').textContent = title;
  $('paths').replaceChildren();
  if (next.status !== 'invalid') {
    for (const [i,key] of ['before','after'].entries()) {
      const check = state.checks[i];
      const row = document.createElement('div');
      row.className = 'trace';
      row.dataset.version = key;
      const label = document.createElement('b');
      label.textContent = t(key);
      const path = document.createElement('span');
      path.textContent = check.path.length
        ? check.path.map(id=>display(state[key],id)).join(' → ')
        : t(check.status === 'unreachable' ? 'lost' : check.status);
      if (check.missing.length) path.textContent += (lang==='zh'?' · 缺失 ID ':' · Missing ID ') + check.missing.join(', ');
      row.append(label,path);
      $('paths').append(row);
    }
  }
  const [start,selected,end] = state.selection;
  const lost = lostRequirements(state.before,state.after,start,end);
  $('lost').hidden = !lost.length;
  $('lost').replaceChildren(t('allLost')+' ('+lost.length+')');
  for (const id of lost) {
    const b = document.createElement('button');
    b.textContent = [...$('via').options].find(o=>o.value===id).text;
    b.title = id;
    b.setAttribute('aria-pressed',String(id===selected));
    b.onclick = ()=>{
      $('via').value=id;
      mode='diff';
      zoom=1;
      refresh();
      $('lost').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    };
    $('lost').append(b);
  }
  $('share').disabled = sample < 0;
  $('fix').hidden = ![0,4].includes(sample);
  $('fix').textContent = t(sample===4?'undoFix':'tryFix');
  showRows();
  draw();
}

function showRows() {
  if (!state) return;
  const rows = changes(state);
  $('count').textContent = rows.length;
  const list = $('rows');
  list.replaceChildren();
  const line = (name,text,kind='') => {
    const li = document.createElement('li');
    const badge = document.createElement('b');
    badge.className = kind;
    badge.textContent = name;
    const content = document.createElement('span');
    content.textContent = text;
    li.append(badge,content);
    list.append(li);
  };
  if (tab==='changes') {
    for (const {kind,text} of rows) {
      const symbol = {added:'+',removed:'−',changed:'~'}[kind];
      line(symbol+' '+t(kind),text,kind);
    }
    if (!rows.length) line('=',t('nochange'));
  } else {
    for (const key of ['before','after']) {
      const g = state[key];
      const name = id => display(g,id)===id ? id : display(g,id)+' ('+id+')';
      for (const e of g.edges) line(t(key),name(e.from)+(lang==='zh'?' 指向 ':' points to ')+name(e.to)+(e.label?' · '+e.label:''));
      if (!g.edges.length) line(t(key),t('noedges'));
    }
  }
}
function draw() {
  if (!state) return;
  all('.trace').forEach(row=>row.classList.toggle('active',row.dataset.version===mode));
  all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(mode===b.dataset.mode)));
  try {
    $('map').replaceChildren(diagram(state,mode,mobile.matches));
    resize();
  } catch {
    reset('error');
    $('notice').textContent=lang==='zh'?'无法布局，请精简流程图后重试。':'Layout failed. Try a smaller graph.';
  }
}
function resize() {
  const svg = $('map').firstChild;
  if (!svg) return;
  const {width,height} = svg.viewBox.baseVal;
  const box = $('viewport');
  const scale = Math.min((box.clientWidth-22)/width,(box.clientHeight-35)/height,1.65)*zoom;
  $('map').style.width = Math.max(1, width*scale)+'px';
  $('fit').textContent = Math.round(scale*100)+'%';
}

function save(name, data, type) {
  const url = URL.createObjectURL(new Blob([data],{type}));
  const link = document.createElement('a');
  link.download=name;
  link.href=url;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url), 30000);
}
const svgText = () => new XMLSerializer().serializeToString($('map').firstChild);
function dialog(title,text) {
  $('dlgTitle').textContent=title;
  $('details').textContent=text;
  $('dialog').showModal();
}
function toast(message) {
  clearTimeout(toastTimer);
  $('toast').textContent=message;
  $('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,2200);
}

$('svg').onclick = ()=>save('route-diff.svg',svgText(),'image/svg+xml');
$('md').onclick = ()=>save('route-review.md',report(state),'text/markdown');
$('bundle').onclick = ()=>save('route-review.zip',zipSync({
  'before.mmd':strToU8(state.texts[0]),'after.mmd':strToU8(state.texts[1]),
  'review.md':strToU8(report(state)),'diagram.svg':strToU8(svgText()),
}),'application/zip');
async function copyText(text, action, success) {
  try {
    await navigator.clipboard.writeText(text);
    toast(t(success));
  } catch {
    dialog(t(action), text);
    const range = document.createRange();
    range.selectNodeContents($('details'));
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
  }
}
$('copy').onclick = ()=>copyText(report(state),'copy','copied');
// Only static example identifiers are shared. Never serialize source or page URL.
$('share').onclick = ()=>{
  if (sample >= 0) copyText(exampleUrl+'#'+samples[sample].key+'-'+lang,'share','shared');
};
$('fix').onclick = ()=>{
  if (sample===0 || sample===4) loadExample(sample===0 ? 4 : 0);
};
$('lang').onclick = ()=>{
  lang=lang==='en'?'zh':'en';
  if (sample<0) translate();
  else loadExample(sample, true);
};
$('help').onclick = ()=>dialog(t('help'), t('starting'));
$('credits').onclick = ()=>dialog(t('credits'), $('licenses').content.textContent);
$('close').onclick = ()=>$('dialog').close();
$('swap').onclick = ()=>{
  const wanted = state?.selection ?? previousSelection;
  const reversed = readBlocks().reverse();
  [inputs[0].value,inputs[1].value] = [inputs[1].value,inputs[0].value];
  pickers.forEach((_,i)=>updatePicker(i,reversed[i]));
  modified();
  run(wanted);
};
$('run').onclick = ()=>{
  run(state?.selection ?? (sample>=0 ? samples[sample].selection : previousSelection)).then(()=>{
    if (mobile.matches && state) $('viewport').scrollIntoView({block:'center'});
  });
};
inputs.forEach((el,i)=>{
  el.oninput=()=>{updatePicker(i);modified()};
  pickers[i].onchange=()=>{
    if (state) previousSelection = state.selection;
    showBlock(i);
    if (missingBlock()) {
      ++revision;
      reset('pickBlock');
    } else run(previousSelection ?? samples[sample]?.selection);
  };
  el.onkeydown=e=>{
    if (e.key==='Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('run').click(); }
  };
  $('load'+i).onclick=()=>{fileTarget=i;$('picker').click()};
});
$('picker').onchange=async e=>{
  const file=e.target.files[0];
  if (!file) return;
  e.target.value='';
  const i=fileTarget;
  if (file.size>72003) return toast(t('tooLarge'));
  try {
    const text = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    inputs[i].value=text;
    inputs[i].oninput();
  } catch { toast(t('unreadable')); }
};
for (const b of all('[data-mode]')) b.onclick=()=>{mode=b.dataset.mode;zoom=1;draw()};
for (const key of ['links','changes']) $(key).onclick=()=>{
  tab=key;
  for (const k of ['links','changes']) $(k).setAttribute('aria-pressed',String(k===key));
  showRows();
};
$('minus').onclick=()=>{zoom=Math.max(.35,zoom/1.3);resize()};
$('plus').onclick=()=>{zoom=Math.min(100,zoom*1.3);resize()};
$('fit').onclick=()=>{zoom=1;resize()};
selectors.forEach(s=>s.onchange=refresh);
new ResizeObserver(resize).observe($('viewport'));
mobile.addEventListener('change',draw);
function loadExample(i, retainView=false) {
  const wanted = retainView ? state?.selection : undefined;
  const blocks = retainView ? readBlocks() : samples[i].blocks ?? [];
  sample=i;
  previousSelection=undefined;
  state=null;
  if (!retainView) {
    mode='diff';
    $('changes').click();
  }
  samples[i].sources.forEach((s,j)=>inputs[j].value=sampleSource(s.trim()));
  translate(blocks);
  return run(wanted ?? samples[i].selection);
}
function replaceEdits() {
  return sample!==-1 || confirm(lang==='zh'?'使用示例替换两个编辑框的内容？':'Replace both edited diagrams with the example?');
}
$('examples').onchange=()=>{
  const i=Number($('examples').value);
  if (i>=0) {
    if (!replaceEdits()) {
      $('examples').value='-1';
      return;
    }
    loadExample(i);
  }
};
function openDemo(initial=false) {
  const match = /^#([a-z]+)-(zh|en)$/.exec(location.hash);
  const i = samples.findIndex(s => s.key === match?.[1]);
  if (i>=0 && replaceEdits()) {
    lang=match[2];
    loadExample(i);
  } else if (initial) loadExample(0);
}
window.addEventListener('hashchange',()=>openDemo());
openDemo(true);
