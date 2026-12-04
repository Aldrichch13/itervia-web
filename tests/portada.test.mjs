import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conFoto } from '../assets/portada.js';

test('conFoto toma los primeros 3 lugares que sí tienen foto', () => {
  const l = [{ id: 'a', photos: [] }, { id: 'b', photos: ['x'] }, { id: 'c' }, { id: 'd', photos: [null, 'y'] }, { id: 'e', photos: ['z'] }, { id: 'f', photos: ['w'] }];
  assert.deepEqual(conFoto(l, 3).map(p => p.id), ['b', 'd', 'e']);
  assert.deepEqual(conFoto(undefined), []);
});

test('la portada conserva sus dos botones de la App Store fijos y la tira de lugares', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal((html.match(/apps\.apple\.com[^"]*ct=web-portada/g) ?? []).length, 2);
  assert.match(html, /id="hero-minis"/);
});
