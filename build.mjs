import { build } from 'esbuild';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const read = path => readFile(path, 'utf8');
const html = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const digest = text => createHash('sha256').update(text).digest('base64');

// Only the flowchart DB is required. Drop other lazy diagram types and
// render-only layout engines from our single-file distribution.
const flowOnly = {
  name: 'mermaid-flow-only',
  setup(ctx) {
    ctx.onResolve({ filter: /.*/ }, args => {
      if (args.kind !== 'dynamic-import' || !args.importer.includes('/mermaid/dist/')) return;
      if (args.path.includes('/flowDiagram-')) return;
      return { path: 'not-used', namespace: 'flow-only' };
    });
    ctx.onLoad({ filter: /.*/, namespace: 'flow-only' }, () => ({
      contents: 'throw Error("Only Mermaid flowcharts are supported.");',
    }));
  }
};

export async function bundle(entry) {
  return build({
    entryPoints: [entry], format: 'iife', target: 'es2022', bundle: true, write: false, loader: {'.mmd': 'text', '.md': 'text'},
    metafile: true, plugins: [flowOnly], minify: true, legalComments: 'inline',
    define: { 'process.env.NODE_ENV': '"production"' }
  });
}

async function licenseText(result) {
  const packages = new Set();
  for (const path of Object.keys(result.metafile.inputs)) {
    const root = path.match(/^.*node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0];
    if (root) packages.add(root);
  }
  const notices = [await read('LICENSE'), 'Bundled dependencies and copyright notices'];
  for (const root of [...packages].sort()) {
    const {name, version, license} = JSON.parse(await read(root + '/package.json'));
    if (name === 'elkjs') throw Error('Unexpected render-only layout bundled.');
    const files = (await readdir(root)).filter(f => /^(license|licence|copying)(\.(md|txt))?$|^THIRD_PARTY_NOTICES$/i.test(f));
    if (!files.length) throw Error('No packaged license for ' + name);
    notices.push(name + ' ' + version + ' · ' + (license || 'see below'));
    for (const file of files) notices.push(await read(root + '/' + file));
  }
  notices.push(await read('docs/embedded-notices.txt'));
  return notices.join('\n\n');
}

if (process.argv[1]?.endsWith('/build.mjs')) {
  const result = await bundle('src/main.js');
  const code = result.outputFiles[0].text;
  if (/<\/script/i.test(code)) throw Error('Unsafe inline script boundary.');
  const notices = await licenseText(result);
  const styles = await read('src/style.css');
  const output = (await read('src/index.html'))
    .replace('%%CSS%%', () => (styles))
    .replace('%%NOTICES%%', () => html(notices))
    .replace('%%HASH%%', digest(code))
    .replace('%%APP%%', () => code);
  await mkdir('dist', {recursive: true});
  await writeFile('dist/index.html', output);
  const { buildGuides } = await import('./scripts/guides.mjs');
  await buildGuides();
  console.log('Offline HTML:', Buffer.byteLength(output), 'bytes');
}
