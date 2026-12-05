// itervia-web#21: la frase de guardado es pura. Importa app.js solo si hay DOM; si no, se prueba por texto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../assets/app.js', import.meta.url), 'utf8');
test('guardaFrase menciona el lugar o el plan', () => {
  const m = app.match(/export function guardaFrase[\s\S]*?\n}\n/)[0];
  const f = new Function(`${m.replace('export ', '')}; return guardaFrase;`)();
  assert.match(f('Café Tal'), /guardas Café Tal en tu lista/);
  assert.match(f(), /guardas este plan/);
  assert.match(f('  '), /guardas este plan/);
});
