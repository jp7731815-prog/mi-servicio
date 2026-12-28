// Copia local de Firebase: prepara una iglesia, manda un mensaje y cambia el rol, para ver si el celular avisa con la app cerrada
import fs from 'node:fs';
const P = 'demo-mi-servicio', C = 'prueba234567', DB = `http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents/iglesias/${C}`;
const api = async (u, o) => { const r = await fetch(u, { ...o, headers: { 'Content-Type': 'application/json', ...o.headers } }), j = await r.json(); if (!r.ok) throw Error(u + ' ' + JSON.stringify(j)); return j; };
const s = x => ({ stringValue: x }), pon = (r, fields) => api(DB + r, { method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ fields }) });
const rol = (v, l) => pon('', { dueno: s('jefe'), datos: s(JSON.stringify({ v, i: 'Prueba', s: l, a: [] })) });
const [, , q] = process.argv;
if (q === 'preparar') {
  const e = `m1@${P}.firebaseapp.com`, u = await api('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x', { method: 'POST', body: JSON.stringify({ email: e, password: 'secreta1', returnSecureToken: true }) });
  await rol(2, [['2099-01-08', '10:00', 'Alabanza', 'Juliano', '']]); console.log(JSON.stringify({ cod: C, e, k: 'secreta1', sil: u.localId, uid: '', api: 'x', p: P, local: '10.0.2.2' }));
} else if (q === 'cambiar') { await rol(3, [['2099-01-07', '10:00', 'Alabanza', 'Juliano', '']]); console.log('cambiado'); }
else { await pon('/mensajes/m' + Date.now(), { d: s('jefe'), n: s('Jorge'), t: s('Hermano, no es el 8, es el 7'), j: { booleanValue: true }, s: { timestampValue: new Date().toISOString() } }); console.log('mandado'); }
