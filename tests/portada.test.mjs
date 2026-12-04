// Lugares con foto junto al botón de descarga de la portada (itervia-web#18).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lugaresConFoto } from '../assets/portada.js';

const html = readFileSync(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');

test('lugaresConFoto toma solo lugares con foto, en orden, hasta n', () => {
  const ps = [{ id: 'a', photos: [] }, { id: 'b', photos: ['x'] }, { id: 'c' }, { id: 'd', photos: [null, 'y'] },
    { id: 'e', photos: ['z'] }, { id: 'f', photos: ['w'] }];
  assert.deepEqual(lugaresConFoto(ps, 3).map(p => p.id), ['b', 'd', 'e']);
  assert.deepEqual(lugaresConFoto(ps, 2).map(p => p.id), ['b', 'd']);
  assert.deepEqual(lugaresConFoto(undefined), []);
  assert.deepEqual(lugaresConFoto([{ id: 'a' }, null]), []);
});

test('la portada tiene el contenedor de lugares dentro del hero, junto al botón, y conserva el botón fijo', () => {
  const hero = html.split('<section class="hero">')[1].split('</section>')[0];
  assert.match(hero, /id="hero-places"/);
  assert.match(hero, /apps\.apple\.com[^"]*ct=web-portada/);
  assert.ok(hero.indexOf('hero-stores') < hero.indexOf('hero-places'));
});
