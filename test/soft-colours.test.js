// test/soft-colours.test.js
//
// `bg-success/15` and the like. The colours are CSS variables, which Tailwind can't make
// see-through by itself, so these had no rule at all. Nothing says so when that happens:
// a label just has no background, and a bar's text runs through what's behind it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';

import config from '../tailwind.config.js';

const src = new URL('../src/', import.meta.url);
const files = readdirSync(src, { recursive: true }).filter((file) => /\.jsx?$/.test(file))
  .map((file) => ({ file: file.replaceAll('\\', '/'), code: readFileSync(new URL(file, src), 'utf8') }));

async function rulesFor(classes) {
  const { css } = await postcss([tailwindcss({ ...config, content: [{ raw: classes.join(' ') }] })])
    .process('@tailwind utilities;', { from: undefined });
  const rules = {};
  postcss.parse(css).walkRules((rule) => { rules[rule.selector.replaceAll('\\', '').slice(1)] = rule.nodes.at(-1).value; });
  return rules;
}

test('every see-through colour in the code has a rule', async () => {
  const used = [...new Set(files.flatMap(({ code }) =>
    code.match(/(?<![\w-])(?:bg|text|border|ring|divide|from|via|to|fill|stroke)-[a-z-]+\/\d+/g) ?? []))];
  const rules = await rulesFor(used);
  assert.ok(used.length > 40);
  assert.deepEqual(used.filter((name) => !rules[name]), []);
});

test('only backgrounds have a base of their own, and plain colours stay as they were', async () => {
  const rules = await rulesFor(['bg-accent', 'bg-accent/15', 'text-accent/15', 'border-accent/15', 'bg-surface/90']);
  assert.deepEqual(rules, {
    'bg-accent': 'var(--color-accent)',
    'bg-accent/15': 'color-mix(in srgb, var(--color-accent) 15%, var(--tint-base))',
    'text-accent/15': 'color-mix(in srgb, var(--color-accent) 15%, transparent)',
    'border-accent/15': 'color-mix(in srgb, var(--color-accent) 15%, transparent)',
    'bg-surface/90': 'color-mix(in srgb, var(--color-surface) 90%, transparent)',
  });
});

// The four sets of colours: the shop's own and the admin's, each in light and dark.
const styles = readFileSync(new URL('styles/globals.css', src), 'utf8');
function coloursOf(selector) {
  const block = styles.slice(styles.indexOf(`${selector} {`)).split('}')[0];
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]));
}
const light = coloursOf(':root');
const dark = { ...light, ...coloursOf('html.dark') };
const shop = { light, dark };
const admin = { 'admin light': { ...light, ...coloursOf('.admin-theme-light') }, 'admin dark': { ...dark, ...coloursOf('.admin-theme-dark') } };

function rgb(colours, value) {
  const [, name] = value.match(/^var\(--([\w-]+)\)$/) ?? [];
  return name ? rgb(colours, colours[name]) : [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16));
}
function brightness(colour) {
  const [r, g, b] = colour.map((part) => part / 255).map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(one, other) {
  const [dim, bright] = [brightness(one), brightness(other)].sort((a, b) => a - b);
  return (bright + 0.05) / (dim + 0.05);
}

test('text stays readable on a soft background of its own colour', () => {
  const tints = Object.keys(config.theme.extend.backgroundColor);
  let pairs = 0;
  const faint = new Set();
  for (const { file, code } of files) {
    const sets = /admin/i.test(file) ? admin : file.startsWith('components/ui/') ? { ...shop, ...admin } : shop;
    for (const [classes] of code.matchAll(/(["'`])(?:(?!\1).)*\1/g)) {
      for (const [, tint, strength] of classes.matchAll(/(?<![\w-])bg-([a-z-]+)\/(\d+)/g)) {
        const text = tints.includes(tint) && [`${tint}-text`, tint].find((name) => new RegExp(`(?<![\\w:-])text-${name}(?![\\w/-])`).test(classes));
        if (!text) continue;
        pairs += 1;
        for (const [set, colours] of Object.entries(sets)) {
          const [top, base] = [rgb(colours, colours[`color-${tint}`]), rgb(colours, colours['tint-base'])];
          const behind = top.map((part, i) => (part * strength + base[i] * (100 - strength)) / 100);
          const ratio = contrast(rgb(colours, colours[`color-${text}`]), behind);
          if (ratio < 4.5) faint.add(`${file}: text-${text} on bg-${tint}/${strength} is ${ratio.toFixed(2)}:1 in ${set}`);
        }
      }
    }
  }
  assert.ok(pairs > 40);
  assert.deepEqual([...faint], []);
});
