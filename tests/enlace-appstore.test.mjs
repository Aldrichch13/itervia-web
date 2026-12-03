// Auditoría del paso web → App Store (issue #15, itervia-web#13): cada página de portada, /lugar/,
// /plan/ y /plan/<ocasión>/<slug>/ debe tener un enlace a la tienda con el `ct` de su tipo y
// conservar un ?c= válido. Estática: lee el HTML y los módulos; no abre navegador ni registra nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { campanaDePagina, campanaFinal } from '../assets/campana.js';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TIENDA = /^https:\/\/apps\.apple\.com\/app\/apple-store\/id6758466804\?/;

function paginas(dir = RAIZ, acc = []) {
  for (const n of readdirSync(dir)) {
    if (['.git', 'node_modules', 'tests', 'scripts', 'assets'].includes(n)) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) paginas(p, acc);
    else if (n === 'index.html') acc.push(p);
  }
  return acc;
}
const urlDe = (archivo) => {
  const r = '/' + archivo.slice(RAIZ.length + 1).replace(/index\.html$/, '');
  return r;
};
const leer = (p) => readFileSync(p, 'utf8');

// ¿La página carga assets/app.js, directa o por otro módulo? (ahí se reescribe el botón superior)
function cargaAppJs(html) {
  const vistos = new Set();
  const visita = (ruta) => {
    if (vistos.has(ruta)) return false;
    vistos.add(ruta);
    const f = join(RAIZ, ruta);
    if (!existsSync(f)) return false;
    if (ruta === 'assets/app.js') return true;
    return importes(leer(f), dirname(ruta)).some(visita);
  };
  return importes(html, '').some(visita);
}
function importes(codigo, base) {
  return [...codigo.matchAll(/from\s+['"]([^'"]+)['"]/g)].map(m => m[1])
    .map(r => r.startsWith('/') ? r.slice(1) : join(base, r));
}
const esRedireccion = (html) => /http-equiv="refresh"/i.test(html) && !/class="topbar"/.test(html);

// Páginas legales y de soporte: no son parte del embudo del issue #15 y hoy no llevan botón a la tienda.
const SIN_ENLACE = new Set(['/eliminar-cuenta/', '/privacidad/', '/soporte/']);
const todas = paginas().filter(p => !esRedireccion(leer(p)) && !SIN_ENLACE.has(urlDe(p)));

test('hay páginas de cada tipo que auditar', () => {
  const tipos = new Set(todas.map(p => campanaDePagina(urlDe(p))));
  for (const t of ['web-portada', 'web-lugar', 'web-plan', 'web-ruta']) assert.ok(tipos.has(t), `sin páginas ${t}`);
});

test('el módulo de enlaces usa el ct de la página y respeta ?c=', () => {
  const app = leer(join(RAIZ, 'assets/app.js'));
  const cfg = leer(join(RAIZ, 'assets/config.js'));
  assert.match(app, /campanaFinal\(location\.pathname, location\.search\)/);
  assert.match(app, /href: appStoreLink\(\)/, 'storeButtons debe usar appStoreLink()');
  assert.match(app, /\.topbar a\[href="\/#descargar"\][\s\S]{0,40}appStoreLink\(\)/);
  assert.doesNotMatch(cfg, /appStoreUrl:[^\n]*ct=/, 'config.js no debe fijar un ct');
  assert.equal(campanaFinal('/lugar/x/', '?c=ads-bares'), 'ads-bares');
});

for (const archivo of todas) {
  const url = urlDe(archivo);
  test(`${url || '/'} enlaza a la App Store con ${campanaDePagina(url)}`, () => {
    const html = leer(archivo);
    const esperado = campanaDePagina(url);
    const enlaces = [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(m => m[1].replaceAll('&amp;', '&'));
    const estaticos = enlaces.filter(h => TIENDA.test(h));
    for (const h of estaticos) {
      assert.equal(new URL(h).searchParams.get('ct'), esperado, `ct incorrecto en ${h}`);
    }
    const botonSuperior = enlaces.includes('/#descargar');
    assert.ok(estaticos.length > 0 || (botonSuperior && cargaAppJs(html)),
      'sin enlace a la tienda: ni estático ni botón superior reescrito por app.js');
    // Un botón superior que app.js no reescribe pierde el ct y el ?c= del anuncio.
    if (botonSuperior && !estaticos.length) assert.ok(cargaAppJs(html), 'botón /#descargar sin app.js');
  });
}
