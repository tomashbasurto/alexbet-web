// AlexBet · Invita a un amigo: si alguien se registra con el link de otro usuario (?r=u-XXXXXXXXXX),
// los dos reciben 7 días de Premium. Corre en GitHub Actions con la cuenta de servicio (FIREBASE_SERVICE_ACCOUNT).
// Límites contra abuso: la cuenta nueva debe tener menos de 30 días, cada invitado se paga una sola vez,
// y cada usuario cobra como máximo 3 invitados por día y 15 en total.
'use strict';
const crypto = require('crypto');
const PROJECT = 'alexbet-e14aa', DIAS = 7, PRUEBA_DIAS = 15, DIA = 864e5, MAX_DIA = 3, MAX_TOTAL = 15;
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const b64u = b => Buffer.from(b).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
async function token(sa) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({alg: 'RS256', typ: 'JWT'}));
  const body = b64u(JSON.stringify({iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600}));
  const sig = b64u(crypto.createSign('RSA-SHA256').update(head + '.' + body).sign(sa.private_key));
  const r = await fetch('https://oauth2.googleapis.com/token', {method: 'POST', headers: {'content-type': 'application/x-www-form-urlencoded'}, body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${head}.${body}.${sig}`});
  const j = await r.json(); if (!j.access_token) throw new Error('token: ' + JSON.stringify(j).slice(0, 200)); return j.access_token;
}
const val = v => !v ? null : v.stringValue ?? v.timestampValue ?? v.integerValue ?? v.doubleValue ?? v.booleanValue ?? null;
const ms = v => { if (v == null) return 0; if (typeof v === 'number') return v; const t = Date.parse(v); return isNaN(t) ? (+v || 0) : t; };

(async () => {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim(); if (!raw) { console.log('Falta FIREBASE_SERVICE_ACCOUNT'); return; }
  const H = {authorization: 'Bearer ' + await token(JSON.parse(raw)), 'content-type': 'application/json'};
  const U = []; let page = '';
  for (let i = 0; i < 40; i++) {
    const r = await fetch(`${BASE}/users?pageSize=300${page ? '&pageToken=' + page : ''}`, {headers: H}); if (!r.ok) { console.log('No pude leer usuarios: HTTP ' + r.status); return; }
    const j = await r.json(); (j.documents || []).forEach(d => { const f = d.fields || {}; U.push({uid: d.name.split('/').pop(), f: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, val(v)]))}); });
    if (!j.nextPageToken) break; page = j.nextPageToken;
  }
  const code = uid => 'u-' + uid.slice(0, 10).toLowerCase(), byCode = {};
  U.forEach(u => { byCode[code(u.uid)] = u; });
  const hoy = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
  const pend = U.filter(u => /^u-[a-z0-9]{4,10}$/.test(u.f.ref || '') && !u.f.refPagado && Date.now() - ms(u.f.creado) < 30 * DIA);
  let n = 0;
  const extend = (u, extra) => { const base = Math.max(Date.now(), ms(u.f.premiumHasta), ms(u.f.creado) + PRUEBA_DIAS * DIA); return new Date(base + DIAS * DIA).toISOString(); };
  const patch = async (uid, fields) => { const mask = Object.keys(fields).map(k => 'updateMask.fieldPaths=' + k).join('&');
    const r = await fetch(`${BASE}/users/${uid}?${mask}`, {method: 'PATCH', headers: H, body: JSON.stringify({fields})}); if (!r.ok) throw new Error('PATCH ' + uid.slice(0, 6) + ' HTTP ' + r.status); };
  for (const u of pend) {
    const rf = byCode[u.f.ref];
    if (!rf || rf.uid === u.uid || (rf.f.email && rf.f.email === u.f.email)) { await patch(u.uid, {refPagado: {booleanValue: true}, refNota: {stringValue: 'sin anfitrión válido'}}); continue; }
    const tot = +(rf.f.refN || 0), dia = rf.f.refDia === hoy ? +(rf.f.refHoy || 0) : 0;
    if (tot >= MAX_TOTAL || dia >= MAX_DIA) continue; // se paga otro día
    await patch(u.uid, {premiumHasta: {timestampValue: extend(u)}, refPagado: {booleanValue: true}});
    await patch(rf.uid, {premiumHasta: {timestampValue: extend(rf)}, refN: {integerValue: String(tot + 1)}, refDia: {stringValue: hoy}, refHoy: {integerValue: String(dia + 1)}});
    rf.f.refN = tot + 1; rf.f.refDia = hoy; rf.f.refHoy = dia + 1; rf.f.premiumHasta = extend(rf); n++;
  }
  console.log(`Usuarios ${U.length} · invitados pendientes ${pend.length} · premiados ${n}`);
})();
