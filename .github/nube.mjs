// Prueba Mi Servicio contra una copia local de Firebase, con las mismas reglas
import { chromium } from 'playwright-core';
import assert from 'node:assert';
const P = 'demo-mi-servicio', DB = 'http://127.0.0.1:8080', AU = 'http://127.0.0.1:9099';
const nav = await chromium.launch({ channel: 'chrome' }), mal = [];
const abre = async (tel) => {
  const c = await nav.newContext({ timezoneId: 'America/Mexico_City', viewport: { width: 360, height: 800 } });
  await c.addInitScript(([P, DB, AU, tel]) => {
    window.NUBE_PRUEBA = { p: P, k: 'x', db: DB, au: AU + '/identitytoolkit.googleapis.com', to: AU + '/securetoken.googleapis.com' };
    if (tel) window.Telefono = { recordatorios: x => window.rec = JSON.parse(x), nube: x => window.nu = JSON.parse(x), enlace: x => window.en = JSON.parse(x), compartir: x => window.com = x, hablar() {}, guardar: (n, x) => window.gua = x, archivo: (n, t, x) => window.arch = [n, t, atob(x).length] };
  }, [P, DB, AU, tel]);
  const g = await c.newPage(); g.on('pageerror', e => mal.push(e.message));
  await g.route(/fonts\./, r => r.abort());
  await g.goto('file://' + process.cwd() + '/pantalla/index.html', { waitUntil: 'domcontentloaded' }); return g;
};
const dia = n => { const d = new Date(Date.now() + n * 864e5); return d.toISOString().slice(0, 10); };
const servicio = async (g, t, p, n) => { await g.click('[data-a=nuevo]'); await g.fill('#f-t', t); await g.fill('#f-p', p); await g.fill('#f-d', dia(n)); await g.fill('#f-h', '10:00'); await g.click('#dk'); await g.waitForSelector('dialog', { state: 'hidden' }); };
const cuenta = async (g, modo, correo, clave) => { await g.selectOption('#f-m', modo); await g.fill('#f-c', correo); await g.fill('#f-k', clave); await g.click('#dk'); };
const subio = g => g.waitForFunction(() => document.querySelector('#rol').innerText.includes('Guardado en la nube'));

const j = await abre(true);
await j.click('[data-a=jefe]'); await j.fill('#f-i', 'Iglesia de prueba'); await j.click('#dk'); await j.waitForSelector('dialog', { state: 'hidden' });
await servicio(j, 'Predicación', 'Juliano', 5);
await j.click('#rol [data-a=conectar]'); await cuenta(j, 'n', 'encargado@example.com', 'secreta1'); await subio(j);
await j.click('[data-a=invitar]'); const inv = await j.evaluate(() => window.com), cod = inv.match(/código: (\S+)/)[1]; console.log(inv);

const h = await abre(true);
await h.click('[data-a=recibir]'); await h.fill('#f-x', 'AAAA-BBBB-CCCC'); await h.click('#dk'); await h.waitForFunction(() => document.querySelector('#de').textContent); console.log('código malo:', await h.innerText('#de'));
await h.fill('#f-x', cod.toLowerCase()); await h.click('#dk'); await h.fill('#f-q', 'juliano'); await h.click('#dk'); await h.waitForSelector('dialog', { state: 'hidden' });
assert.match(await h.innerText('#rol .box'), /Predicación/); assert.equal((await h.evaluate(() => window.rec)).length, 2);
console.log('al celular:', JSON.stringify(await h.evaluate(() => window.nu)));

await servicio(j, 'Alabanza', 'Marta y Juliano', 3); await subio(j); await j.waitForTimeout(1500); await subio(j);
await h.click('[data-a=revisar]'); await h.waitForFunction(() => document.querySelector('#rol .box').innerText.includes('Alabanza')); assert.equal((await h.evaluate(() => window.rec)).length, 4);

// sin internet: se guarda y sube al volver
await j.context().setOffline(true); await servicio(j, 'Limpieza', 'Luis', 6); await j.waitForFunction(() => document.querySelector('#rol').innerText.includes('No hay internet'));
await j.context().setOffline(false); await subio(j); await h.click('[data-a=revisar]'); await h.waitForFunction(() => document.querySelector('#rol').innerText.includes('Limpieza'));

// el hermano solo ve: no puede agregar, invitar, editar ni volverse encargado
for (const t of ['rol', 'avi', 'aju']) { await h.click(`nav [data-t=${t}]`); const a = await h.$$eval('main>section:not([hidden]) [data-a]', l => l.map(x => x.dataset.a)); console.log('hermano en', t, a.join(' ')); assert.ok(!a.some(x => ['nuevo', 'rotar', 'invitar', 'mandar', 'avisar', 'editar', 'quitar', 'aviso', 'conectar', 'nombre', 'jefe', 'modo', 'borrar'].includes(x))); }
// mensajes entre los dos
await h.click('nav [data-t=rol]'); await h.click('[data-a=duda]'); await h.fill('#tx', 'Hermano, ¿es el 8? <b>x</b>'); await h.click('#fm .go'); await h.waitForSelector('.b.yo:has-text("¿es el 8? <b>x</b>")');
await j.waitForSelector('#nu:not([hidden])', { timeout: 40000 }); await j.click('nav [data-t=men]'); await j.waitForSelector('.b:has-text("juliano") , .b:has-text("Juliano")');
await j.fill('#tx', 'No, es el 7. Ya lo cambio'); await j.click('#fm .go'); if (await j.isVisible('#f-q')) { await j.fill('#f-q', 'Jorge'); await j.click('#dk'); await j.waitForSelector('#dg', { state: 'hidden' }); await j.click('#fm .go'); }
const t1 = Date.now(); await h.waitForSelector('.b:has-text("Jorge (encargado)"):has-text("es el 7")'); console.log('mensaje visto en', Date.now() - t1, 'ms'); await h.screenshot({ path: 'men.png' });
assert.ok((await h.evaluate(() => window.en)).cod); await j.click('nav [data-t=rol]');
// archivo de casi 4 MB y foto
await h.click('nav [data-t=men]'); await h.setInputFiles('#fa', { name: 'Rol.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(3900000, 65) }); await h.waitForSelector('.b.yo:has-text("Rol.pdf")', { timeout: 60000 }); await j.click('nav [data-t=men]'); await j.locator('.b:has-text("Rol.pdf") [data-a=bajaF]').click(); await j.waitForFunction(() => window.arch); assert.deepEqual(await j.evaluate(() => window.arch), ['Rol.pdf', 'application/pdf', 3900000]);
await h.setInputFiles('#fa', { name: 'f.png', mimeType: 'image/png', buffer: await h.screenshot() }); await h.waitForSelector('.b.yo img'); await j.locator('.b:has-text("Foto") [data-a=bajaF]').click(); await j.waitForSelector('.b img'); console.log('archivos bien');
await j.locator('.b:has-text("Rol.pdf") [data-a=borraM]').click(); await j.click('#dk'); await j.waitForFunction(() => !document.querySelector('#ms').innerText.includes('Rol.pdf')); await j.click('nav [data-t=rol]');
// nadie puede hacerse pasar por el encargado, ni leer sin cuenta
{ const e = await h.evaluate(() => window.en), U = `${DB}/v1/projects/${P}/databases/(default)/documents`, x = await (await fetch(`${AU}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=x`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e.e, password: e.k, returnSecureToken: true }) })).json();
  const m = (jf, d) => fetch(`${U}:commit`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + x.idToken }, body: JSON.stringify({ writes: [{ update: { name: `projects/${P}/databases/(default)/documents/iglesias/${e.cod}/mensajes/z${jf}`, fields: { d: { stringValue: d }, n: { stringValue: 'Jorge' }, t: { stringValue: 'falso' }, j: { booleanValue: jf } } }, updateTransforms: [{ fieldPath: 's', setToServerValue: 'REQUEST_TIME' }] }] }) }).then(r => r.status);
  assert.equal(await m(true, x.localId), 403); assert.equal(await m(false, 'otro'), 403); assert.equal((await fetch(`${U}/iglesias/${e.cod}/mensajes`)).status, 403); }
// el encargado borra un mensaje ajeno
await j.click('nav [data-t=men]'); await j.locator('.b:not(.yo) [data-a=borraM]').first().click(); await j.click('#dk'); await j.waitForFunction(() => !document.querySelector('#ms').innerText.includes('¿es el 8?')); await j.click('nav [data-t=rol]'); await h.click('nav [data-t=rol]');

// otro celular del encargado: recupera el rol y el mismo código
const k = await abre(true); await k.click('[data-a=jefe]'); await k.click('#dn'); await k.click('#rol [data-a=conectar]');
await cuenta(k, 'y', 'encargado@example.com', 'mala123'); await k.waitForFunction(() => document.querySelector('#de').textContent); console.log('clave mala:', await k.innerText('#de'));
await cuenta(k, 'y', 'encargado@example.com', 'secreta1'); await k.waitForFunction(() => document.querySelector('#rol').innerText.includes('Limpieza'));
await k.click('[data-a=invitar]'); assert.ok((await k.evaluate(() => window.com)).includes(cod));
await k.click('nav [data-t=aju]'); await k.click('[data-a=resp]'); const S = JSON.parse(await k.evaluate(() => window.gua)).S; assert.ok(!S.tok && !S.cod);

// reglas: otra cuenta no puede cambiarlo, nadie puede ver la lista de iglesias
const c = cod.replaceAll('-', '').toLowerCase(), U = `${DB}/v1/projects/${P}/databases/(default)/documents/iglesias`;
const o = await (await fetch(`${AU}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'otro@example.com', password: 'secreta2', returnSecureToken: true }) })).json();
const cuerpo = d => JSON.stringify({ fields: { dueno: { stringValue: d }, datos: { stringValue: '{}' } } });
const pon = (h, d) => fetch(`${U}/${c}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', ...h }, body: cuerpo(d) }).then(r => r.status);
assert.equal(await pon({}, o.localId), 403); assert.equal(await pon({ Authorization: 'Bearer ' + o.idToken }, o.localId), 403);
assert.equal((await fetch(U)).status, 403); assert.equal((await fetch(`${U}/${c}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + o.idToken } })).status, 403);
await k.click('[data-a=borrar]'); await k.click('#dk'); await k.waitForSelector('dialog', { state: 'hidden' }); assert.equal((await fetch(`${U}/${c}`)).status, 404);
assert.deepEqual(mal, []); console.log('NUBE BIEN'); await nav.close();
