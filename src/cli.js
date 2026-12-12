#!/usr/bin/env node
import { readFile, stat } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { checkRoute, compare } from './compare.js';
import { routeImpact } from './impact.js';
import { impactReport, report } from './report.js';

const usage = `Usage: node src/cli.js BEFORE AFTER (--from ID --via ID --to ID | --impact)
       [--before-block N] [--after-block N] [--fail-on-regression] [--lang en|zh]

Write a Markdown review to stdout. Choose one mode.
  --from ID --via ID --to ID   Check a required step using three distinct IDs.
  --impact                     Find reachability changes between shared nodes.
Node IDs are case-sensitive. Omit all three IDs when using --impact.
For each Markdown file with multiple Mermaid blocks, select one by number
in document order, starting at 1. Plain Mermaid files need no block number.
With --fail-on-regression, exit 1 if a previously required step stops being
required or its route disappears. In impact mode, exit 1 only when at least
one shared pair loses reachability. Input or syntax errors exit 2.`;

function blockNumber(values, key) {
  const entries = values[key];
  if (!entries) return undefined;
  const number = Number(entries[0]);
  if (entries.length !== 1 || !/^[1-9][0-9]*$/.test(entries[0]) || !Number.isSafeInteger(number)) {
    throw new Error('--' + key + ' expects one positive integer starting at 1.');
  }
  return number;
}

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
        impact: { type: 'boolean', default: false },
        'before-block': { type: 'string', multiple: true },
        'after-block': { type: 'string', multiple: true },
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
  const invalidSelection = values.impact
    ? selection.some(id => id !== undefined)
    : selection.some(id => !id) || new Set(selection).size !== 3;
  if (invalidSelection || positionals.length !== 2 || !['en', 'zh'].includes(values.lang)) {
    throw new Error(usage);
  }
  return {
    files: positionals,
    blocks: [blockNumber(values, 'before-block'), blockNumber(values, 'after-block')],
    selection,
    impactMode: values.impact,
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
  const { files, selection, blocks, lang, failOnRegression } = opts;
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
        graphs.push(await parseFlow(source, blocks[i]));
      } catch (error) {
        const message = /multiple Mermaid blocks/i.test(error.message)
          ? 'Found multiple Mermaid blocks. Select one with --' + sides[i].toLowerCase() + '-block N.'
          : error.message;
        throw new Error(sides[i] + ': ' + message);
      }
    }
    const [before, after] = graphs;
    if (opts.impactMode) {
      const impact = routeImpact(before, after);
      console.log(impactReport({ before, after, blocks, lang, impact }));
      return failOnRegression && impact.lost.length > 0 ? 1 : 0;
    }
    const checks = graphs.map(graph => checkRoute(graph, ...selection));
    console.log(report({ before, after, diff: compare(before, after), selection, checks, blocks, lang }));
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
