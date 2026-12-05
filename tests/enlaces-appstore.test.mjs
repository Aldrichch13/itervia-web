// Auditoría del paso web → App Store en cada tipo de página (itervia-web#15, assets/campana.js).
// Es estática: lee el HTML y los módulos; no abre navegador ni registra nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { campanaDePagina, campanaFinal } from '../assets/campana.js';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const leer = r => readFileSync(join(RAIZ, r), 'utf8');

function paginas(dir) {
  const salida = [];
  const recorre = d => {
    for (const n of readdirSync(join(RAIZ, d))) {
      const r = join(d, n);
      if (statSync(join(RAIZ, r)).isDirectory()) recorre(r);
      else if (n === 'index.html') salida.push(r);
    }
  };
  recorre(dir);
  return salida;
}
const rutaDe = f => '/' + relative(RAIZ, join(RAIZ, f)).split(sep).slice(0, -1).join('/') + (f === 'index.html' ? '' : '/');

const config = leer('assets/config.js');
const APPSTORE = config.match(/appStoreUrl:\s*'([^']+)'/)?.[1];
const ID_APP = APPSTORE?.match(/id(\d+)/)?.[1];

// Páginas que muestran lugares o planes y deben llevar a la tienda, con su tipo esperado.
const lugares = paginas('lugar');
const planes = paginas('plan');
// /plan/index.html solo redirige a la portada (meta refresh): no es aterrizaje.
const esRedireccion = f => /http-equiv="refresh"/.test(leer(f));
const aterrizajes = [
  ['index.html', 'web-portada'],
  ...lugares.map(f => [f, 'web-lugar']),
  ...planes.filter(f => !esRedireccion(f)).map(f => [f, null]),
];

test('la URL base de la tienda trae app, pt y mt, y no trae ct (lo pone appStoreLink)', () => {
  assert.ok(APPSTORE, 'falta appStoreUrl en assets/config.js');
  const u = new URL(APPSTORE);
  assert.equal(u.hostname, 'apps.apple.com');
  assert.ok(u.searchParams.get('pt'), 'falta pt (proveedor)');
  assert.equal(u.searchParams.get('mt'), '8');
  assert.equal(u.searchParams.has('ct'), false);
});

test('la portada: todo enlace a la App Store lleva ct=web-portada y la misma base', () => {
  const html = leer('index.html');
  const enlaces = [...html.matchAll(/href="(https:\/\/apps\.apple\.com[^"]+)"/g)].map(m => m[1].replaceAll('&amp;', '&'));
  assert.ok(enlaces.length >= 2, 'la portada debe tener el botón del héroe y el del final');
  for (const e of enlaces) {
    const u = new URL(e);
    assert.equal(u.searchParams.get('ct'), 'web-portada', e);
    const base = new URL(APPSTORE);
    assert.equal(u.origin + u.pathname, base.origin + base.pathname, 'misma app que config.js');
    assert.equal(u.searchParams.get('pt'), base.searchParams.get('pt'), 'mismo pt que config.js');
    assert.equal(u.searchParams.get('mt'), base.searchParams.get('mt'), 'mismo mt que config.js');
  }
});

test('cada página aterriza con app.js (directo o por plan.js / ruta.js) y su barra superior apunta a la tienda', () => {
  const huecos = [];
  for (const [f] of aterrizajes) {
    const html = leer(f);
    const modulo = html.match(/import\s*\{[^}]*\}\s*from\s*'\/assets\/(\w+)\.js'/s)?.[1];
    const importaApp = /from\s*'\/assets\/app\.js'/.test(html);
    // plan.js y ruta.js importan app.js; se comprueba abajo que además usan storeButtons.
    if (!importaApp && !['plan', 'ruta'].includes(modulo)) huecos.push(`${f}: no carga app.js`);
    if (!/<a[^>]*class="[^"]*topbar|class="topbar"/.test(html) && f !== 'index.html') huecos.push(`${f}: sin barra superior`);
    // El botón de la barra lo reescribe app.js solo si es exactamente /#descargar.
    if (f !== 'index.html' && !/<a [^>]*href="\/#descargar"/.test(html)) huecos.push(`${f}: el botón Descargar no es /#descargar`);
  }
  assert.deepEqual(huecos, []);
});

test('plan.js y ruta.js ponen botones de tienda con storeButtons (ct por tipo)', () => {
  for (const m of ['plan', 'ruta']) {
    const js = leer(`assets/${m}.js`);
    assert.match(js, /from '\/assets\/app\.js'/, `${m}.js debe importar app.js`);
    assert.match(js, /storeButtons\(\)/, `${m}.js debe usar storeButtons()`);
    assert.doesNotMatch(js, /apps\.apple\.com/, `${m}.js no debe escribir el enlace a mano`);
  }
});

test('app.js arma el enlace con campanaFinal y reescribe el botón de la barra', () => {
  const app = leer('assets/app.js');
  assert.match(app, /\$\{CONFIG\.appStoreUrl\}&ct=\$\{campanaFinal\(location\.pathname, location\.search\)\}/);
  assert.match(app, /\.topbar a\[href="\/#descargar"\]/);
  assert.match(app, /export function storeButtons/);
  assert.match(app, /stickyCTA[\s\S]*openInstallSheet/);
  assert.match(app, /storeButtons\(\)\.map/, 'la hoja de instalación debe usar storeButtons');
});

test('cada página real produce el ct de su tipo y conserva un ?c= válido', () => {
  const malos = [];
  for (const [f, esperado] of aterrizajes) {
    const ruta = rutaDe(f);
    const ct = campanaDePagina(ruta);
    const tipo = esperado ?? (/^\/plan\/ruta\/$/.test(ruta) || ruta.split('/').filter(Boolean).length >= 3 ? 'web-ruta' : 'web-plan');
    if (ct !== tipo) malos.push(`${ruta}: ct=${ct}, esperado ${tipo}`);
    if (campanaFinal(ruta, '?c=ads-cita-reel9') !== 'ads-cita-reel9') malos.push(`${ruta}: no conserva ?c=`);
    if (campanaFinal(ruta, '?c=MAL formato') !== ct) malos.push(`${ruta}: ?c= inválido no cae al ct de la página`);
    if (!/^[a-z0-9-]{1,30}$/.test(ct)) malos.push(`${ruta}: ct fuera de formato`);
  }
  assert.deepEqual(malos, []);
});

test('hay páginas de cada tipo y todas llevan la etiqueta de Smart App Banner de la app', () => {
  const tipos = new Set(aterrizajes.map(([f]) => campanaDePagina(rutaDe(f))));
  for (const t of ['web-portada', 'web-lugar', 'web-plan', 'web-ruta']) assert.ok(tipos.has(t), `sin páginas ${t}`);
  const sin = aterrizajes.map(([f]) => f).filter(f => !leer(f).includes(`app-id=${ID_APP}`));
  assert.deepEqual(sin, []);
});

test('el botón Descargar de la barra no pierde la portada: / existe y tiene #descargar', () => {
  assert.ok(existsSync(join(RAIZ, 'index.html')));
  assert.match(leer('index.html'), /id="descargar"/);
});

// itervia-web#21: junto al botón de descarga, una frase dice qué va a guardar la persona.
test('lugar, plan y ruta dicen junto al botón de descarga qué se guarda en la app', () => {
  const app = leer('assets/app.js');
  assert.match(app, /export function storeNote/);
  assert.match(leer('assets/plan.js'), /storeNote\('[^']*guarda[^']*lista/i);
  assert.match(leer('assets/ruta.js'), /storeNote\('[^']*guarda[^']*lista/i);
  assert.match(leer('assets/plan.js'), /stickyCTA\([^\n]*'Guarda[^']*lista/);
  assert.match(leer('assets/ruta.js'), /stickyCTA\([^\n]*'Guarda[^']*lista/);
  assert.match(leer('lugar/index.html'), /stickyCTA\(place\.name, 'Guarda este lugar en tu lista/);
  // Sin analítica: la frase es texto, no lleva eventos ni enlaces propios.
  assert.doesNotMatch(app.match(/export function storeNote[\s\S]*?\n}\n/)[0], /fetch|href|onclick/);
});
