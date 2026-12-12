#!/usr/bin/env node
import { readFile, stat } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { checkRoute, compare } from './compare.js';
import { report } from './report.js';

const usage = `Usage: node src/cli.js BEFORE.mmd AFTER.mmd --from ID --via ID --to ID
       [--fail-on-regression] [--lang en|zh]

Write a Markdown review to stdout. Supply three distinct, case-sensitive node IDs.
With --fail-on-regression, exit 1 if a previously required step is no longer
required, including when a route disappears. Input or syntax errors exit 2.`;

function options(args) {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: {
        from: { type: 'string' },
        via: { type: 'string' },
        to: { type: 'string' },
        lang: { type: 'string', default: 'en' },
        'fail-on-regression': { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch {
    throw new Error(usage);
  }
  const { values, positionals } = parsed;
  if (values.help) return null;
  const selection = [values.from, values.via, values.to].map(id => id?.trim());
  if (positionals.length !== 2 || selection.some(id => !id) || new Set(selection).size !== 3 ||
      !['en', 'zh'].includes(values.lang)) {
    throw new Error(usage);
  }
  return {
    files: positionals,
    selection,
    lang: values.lang,
    failOnRegression: values['fail-on-regression'],
  };
}

async function readDiagram(path, side) {
  const info = await stat(path).catch(() => null);
  if (!info?.isFile()) throw new Error(side + ': provide a readable local file.');
  // A 24,000 UTF-16-unit diagram needs at most three UTF-8 bytes per unit, plus a BOM.
  if (info.size > 72_003) throw new Error(side + ': use at most 24,000 characters per diagram.');
  const bytes = await readFile(path).catch(() => null);
  if (!bytes) throw new Error(side + ': could not read the diagram.');
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error(side + ': expected a UTF-8 text file.');
  }
}

async function run(args) {
  const opts = options(args);
  if (!opts) {
    console.log(usage);
    return 0;
  }
  const { files, selection, lang, failOnRegression } = opts;
  const sides = ['Before', 'After'];
  const sources = await Promise.all(files.map((path, i) => readDiagram(path, sides[i])));

  // Mermaid initializes its label sanitizer at import time. A blank DOM
  // is enough for parsing. No browser, script execution or external resources.
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM();
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  try {
    const { parseFlow } = await import('./parse.js');
    const graphs = [];
    for (const [i, source] of sources.entries()) {
      try {
        graphs.push(await parseFlow(source));
      } catch (error) {
        throw new Error(sides[i] + ': ' + error.message);
      }
    }
    const [before, after] = graphs;
    const checks = graphs.map(graph => checkRoute(graph, ...selection));
    console.log(report({ before, after, diff: compare(before, after), selection, checks, lang }));
    const regression = checks[0].status === 'required' && checks[1].status !== 'required';
    return failOnRegression && regression ? 1 : 0;
  } finally {
    dom.window.close();
  }
}

try {
  process.exitCode = await run(process.argv.slice(2));
} catch (error) {
  console.error('RouteDiff: ' + error.message);
  process.exitCode = 2;
}
