/*
 * Prueba de humo de la web (Angular) en un navegador real · Clínica Dental Cárdenas
 * Abre cada pantalla del personal y las páginas públicas del paciente y falla si:
 *   - hay un error de JavaScript en la página,
 *   - la API responde 5xx, 401 o 403 (el administrador tiene todos los permisos),
 *   - la pantalla queda vacía o la ruta no existe (redirige a otra).
 * Solo local o en CI (inicia sesión con la contraseña de demostración).
 * Uso:  npm i --no-save playwright && npx playwright install chromium
 *       node pruebas/web-pantallas-e2e.mjs http://localhost:9081
 */
import { chromium } from 'playwright';

const BASE = (process.argv[2] || 'http://localhost:9081').replace(/\/$/, '');
const USER = process.env.E2E_USER || 'admin';
const PASS = process.env.E2E_PASS || 'Clinica2026';

const STAFF = ['/inicio', '/agenda', '/citas/nueva', '/pacientes', '/pacientes/nuevo', '/reportes/anual', '/ortodoncia',
  '/consentimientos', '/reclamos', '/tareas', '/marketing', '/embudo', '/comunicacion', '/laboratorio',
  '/configuracion/anamnesis', '/caja', '/caja/cobro', '/caja/cierre', '/caja/reporte', '/comprobantes',
  '/comprobantes/nuevo', '/insumos', '/catalogo', '/perfil', '/comisiones', '/reportes',
  '/notificaciones', '/usuarios', '/papelera', '/roles', '/inventario', '/mensajes', '/seguimiento', '/seguridad'];
const PUBLIC = ['/login', '/recuperar', '/reservar', '/registro', '/libro-reclamaciones', '/app/ingresar'];

const results = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: 'es-PE', viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
let problems = [];
page.on('pageerror', (e) => problems.push('JS: ' + e.message));
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  const t = m.text();
  // Respuestas HTTP con error ya se cuentan abajo; fuentes externas no dependen del sistema.
  if (/Failed to load resource|fonts\.(googleapis|gstatic)/.test(t)) return;
  problems.push('consola: ' + t.slice(0, 200));
});
page.on('response', (r) => {
  const u = r.url();
  if (!u.startsWith(BASE + '/api/')) return;
  const s = r.status();
  if (s >= 500 || s === 401 || s === 403) problems.push(`API ${s} ${r.request().method()} ${u.slice(BASE.length)}`);
});

async function visit(path, { staff }) {
  problems = [];
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const url = page.url().slice(BASE.length);
  const text = (await page.locator('body').innerText()).trim();
  if (staff && url.startsWith('/login')) problems.push('redirigió al inicio de sesión');
  if (/sin-permiso/.test(url)) problems.push('mostró "sin permiso"');
  if (url.split('?')[0] !== path && !(staff && url.startsWith('/login'))) problems.push('terminó en ' + url + ' (ruta no encontrada o redirigida)');
  if (text.length < 40) problems.push('pantalla vacía');
  results.push({ ok: problems.length === 0, path, detail: problems.join(' | ') });
}

// Páginas públicas (sin sesión)
for (const p of PUBLIC) await visit(p, { staff: false });

// Inicio de sesión real por el formulario
await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
await page.fill('#u', USER);
await page.fill('#p', PASS);
await page.click('button[type=submit]');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 });
results.push({ ok: true, path: 'login', detail: 'sesión iniciada como ' + USER });

for (const p of STAFF) await visit(p, { staff: true });

// Ficha de un paciente y detalle de un comprobante (los primeros que devuelve la API)
async function firstId(path) {
  return page.evaluate(async (u) => {
    const raw = sessionStorage.getItem('cc.token');
    const r = await fetch(u, { headers: { Authorization: 'Bearer ' + JSON.parse(raw) } });
    const b = await r.json();
    const list = Array.isArray(b) ? b : (b.content || b.items || []);
    return list.length ? list[0].id : null;
  }, path);
}
const pat = await firstId('/api/patients?page=0&size=1');
if (pat) { await visit('/pacientes/' + pat, { staff: true }); await visit(`/pacientes/${pat}/editar`, { staff: true }); }
else results.push({ ok: false, path: '/pacientes/:id', detail: 'la API no devolvió pacientes' });
const inv = await firstId('/api/billing/invoices');
if (inv) await visit('/comprobantes/' + inv, { staff: true });
else results.push({ ok: false, path: '/comprobantes/:id', detail: 'la API no devolvió comprobantes' });

// «Mis ganancias» es solo del odontólogo: se entra con su usuario
await page.evaluate(() => sessionStorage.clear());
await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
await page.fill('#u', process.env.E2E_DENTIST || 'dra.cardenas');
await page.fill('#p', PASS);
await page.click('button[type=submit]');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 });
await visit('/mis-ganancias', { staff: true });

await browser.close();
const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'OK   ' : 'FALLA'} ${r.path}${r.detail ? '  ' + r.detail : ''}`);
console.log(`\n${results.length - failed.length}/${results.length} pantallas sin errores`);
process.exit(failed.length ? 1 : 0);
