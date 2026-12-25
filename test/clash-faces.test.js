// test/clash-faces.test.js
//
// Which files the build takes for the logo and headings from what Fontshare
// answers.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { clashFaces } from '../scripts/clash-faces.mjs';

const face = (family, weight) => `@font-face {
  font-family: '${family}';
  src: url('//cdn.fontshare.com/wf/${family.replace(' ', '')}-${weight}.woff2') format('woff2'),
       url('//cdn.fontshare.com/wf/${family.replace(' ', '')}-${weight}.woff') format('woff');
  font-weight: ${weight};
  font-display: swap;
  font-style: normal;
}`;
const clash = [500, 600, 700].map((weight) => face('Clash Display', weight));
const files = [500, 600, 700].map((weight) => ({ weight: String(weight), url: `https://cdn.fontshare.com/wf/ClashDisplay-${weight}.woff2` }));

test('each weight of Clash Display, wherever it is in the answer', () => {
  assert.deepEqual(clashFaces(`/* Clash Display */\n${clash.join('\n')}`), files);
  assert.deepEqual(clashFaces([...clash].reverse().join('\n')), files);
});

test('never another font, even one with the same weights', () => {
  const switzer = [400, 500, 600, 700].map((weight) => face('Switzer', weight));
  assert.deepEqual(clashFaces([...clash, '\n/* Switzer */', ...switzer].join('\n')), files);
  assert.deepEqual(clashFaces([...switzer, ...clash].join('\n')), files);
  assert.throws(() => clashFaces([...switzer, clash[0], clash[2]].join('\n')), /no Clash Display 600/);
});

test('without all three, the page takes them from Fontshare itself', () => {
  for (const answer of ['', '<html>Too many requests</html>', face('Clash Display', 500)]) {
    assert.throws(() => clashFaces(answer), /no Clash Display/);
  }
});
