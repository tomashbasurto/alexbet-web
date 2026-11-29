// v76 · Córners de ligas que ESPN no trae con córners, tomados del feed web de Flashscore.
// Corre después de corners.js y agrega esas ligas y sus partidos a corners.json (mismo formato).
// fs-cache.json guarda los córners de cada partido ya consultado para no repetir pedidos.
const fs = require('fs');
const H = {'x-fsign': 'SW9D1eZo', 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36'};
const F = 'https://global.flashscore.ninja/2/x/feed/';
// [país en Flashscore, regex del torneo, id, nombre, país, bandera]
const LIGAS = [
  ['SPAIN', /^Primera RFEF/, 'esp.rfef1', 'Primera RFEF', 'España', '🇪🇸'],
  ['SPAIN', /^Segunda RFEF/, 'esp.rfef2', 'Segunda RFEF', 'España', '🇪🇸'],
  ['JAPAN', /^J1 League/, 'jpn.1', 'J1 League', 'Japón', '🇯🇵'],
  ['JAPAN', /^J2 League/, 'jpn.2', 'J2 League', 'Japón', '🇯🇵'],
  ['SOUTH KOREA', /^K League 1/, 'kor.1', 'K League 1', 'Corea del Sur', '🇰🇷'],
  ['URUGUAY', /^Liga AUF Uruguaya/, 'uru.1', 'Primera División', 'Uruguay', '🇺🇾'],
  ['COSTA RICA', /^Primera Division/, 'crc.1', 'Primera División', 'Costa Rica', '🇨🇷'],
  ['HONDURAS', /^Liga Nacional/, 'hon.1', 'Liga Nacional', 'Honduras', '🇭🇳'],
  ['GUATEMALA', /^Liga Nacional/, 'gua.1', 'Liga Nacional', 'Guatemala', '🇬🇹'],
  ['EL SALVADOR', /^Primera Division/, 'slv.1', 'Primera División', 'El Salvador', '🇸🇻'],
  ['BOLIVIA', /^Division Profesional/, 'bol.1', 'División Profesional', 'Bolivia', '🇧🇴'],
  ['VENEZUELA', /^Liga FUTVE/, 'ven.1', 'Liga FUTVE', 'Venezuela', '🇻🇪'],
  ['ENGLAND', /^National League$/, 'eng.5', 'National League', 'Inglaterra', '🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}'],
  ['ENGLAND', /^National League North/, 'eng.6n', 'National League North', 'Inglaterra', '🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}'],
  ['ENGLAND', /^National League South/, 'eng.6s', 'National League South', 'Inglaterra', '🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}'],
  ['SWITZERLAND', /^Super League/, 'sui.1', 'Super League', 'Suiza', '🇨🇭'],
  ['SERBIA', /^Mozzart Bet Super Liga/, 'srb.1', 'Super Liga', 'Serbia', '🇷🇸'],
  ['ROMANIA', /^Superliga/, 'rou.1', 'Superliga', 'Rumania', '🇷🇴'],
  ['CROATIA', /^HNL/, 'cro.1', 'HNL', 'Croacia', '🇭🇷'],
  ['CZECH REPUBLIC', /^Chance Liga/, 'cze.1', 'Chance Liga', 'Chequia', '🇨🇿'],
  ['POLAND', /^Ekstraklasa/, 'pol.1', 'Ekstraklasa', 'Polonia', '🇵🇱'],
  ['PORTUGAL', /^Liga Portugal 2/, 'por.2', 'Liga Portugal 2', 'Portugal', '🇵🇹'],
  ['ARGENTINA', /^Primera Nacional/, 'arg.2', 'Primera Nacional', 'Argentina', '🇦🇷'],
  ['UKRAINE', /^Premier League/, 'ukr.1', 'Premier League', 'Ucrania', '🇺🇦'],
];
const findLg = (country, tour) => LIGAS.find(L => L[0] === String(country || '').toUpperCase() && L[1].test(String(tour || '').trim()));
const G = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(F + u, {headers: H}); if (r.ok) return await r.text(); } catch (e) {} await new Promise(r => setTimeout(r, 700)); } return ''; };
const parse = rec => { const o = {}; rec.split('¬').forEach(kv => { const i = kv.indexOf('÷'); if (i > 0) o[kv.slice(0, i)] = kv.slice(i + 1); }); return o; };
const nc = x => 0.5 * (1 + erf(x / Math.SQRT2));
function erf(x) { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; }
const pOver = (L, lam) => 1 - nc((L - lam) / Math.sqrt(1.4 * lam));
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const pool = async (arr, n, fn) => { for (let i = 0; i < arr.length; i += n) await Promise.all(arr.slice(i, i + n).map(fn)); };

(async () => {
  let C = {}; try { C = JSON.parse(fs.readFileSync('fs-cache.json', 'utf8')); } catch (e) {}
  // C[id] = {lid, ts, h, a, hc, ac}  (hc/ac null = sin estadística)
  const statOf = async id => { if (C[id] && C[id].hc !== undefined) return; const s = await G('df_st_1_' + id); const k = s.match(/SG÷Corner kicks¬SH÷(\d+)¬SI÷(\d+)/); C[id] = Object.assign(C[id] || {}, k ? {hc: +k[1], ac: +k[2]} : {hc: null, ac: null}); };
  const up = [];
  // 1) partidos terminados de la última semana y próximos 3 días
  for (let d = -7; d <= 2; d++) {
    const t = await G(`f_1_${d}_3_en_1`); if (!t) continue;
    t.split('~ZA÷').slice(1).forEach(b => {
      const name = b.split('¬')[0], m = /^([^:]+): (.+)$/.exec(name); if (!m) return;
      const L = findLg(m[1], m[2]); if (!L) return;
      b.split('~AA÷').slice(1).forEach(rec => { const id = rec.slice(0, 8), f = parse('AA÷' + rec);
        const ts = +f.AD * 1000;
        if (f.AB === '3') { C[id] = Object.assign(C[id] || {}, {lid: L[2], ts, h: f.AE, a: f.AF}); }
        else if (f.AB === '1' && ts > Date.now() && !up.some(x => x.id === id)) up.push({id, lid: L[2], ts, h: f.AE, a: f.AF, hl: f.OA ? 'https://www.flashscore.com/res/image/data/' + f.OA : '', al: f.OB ? 'https://www.flashscore.com/res/image/data/' + f.OB : ''}); });
    });
  }
  // 2) historial de cada equipo (últimos partidos de liga) desde el H2H de cada partido próximo
  const hist = {};
  await pool(up, 6, async u => {
    const t = await G('df_hh_1_' + u.id); if (!t) return;
    const secs = t.split('~KB÷').slice(1);
    const take = (sec, team) => sec.split('~KC÷').slice(1).map(r => parse('KC÷' + r)).filter(r => { const L = findLg(r.KH, r.KF); return L && L[2] === u.lid; }).slice(0, 10)
      .map(r => { const home = String(r.KS) === 'home'; C[r.KP] = Object.assign(C[r.KP] || {}, {lid: u.lid, ts: +r.KC * 1000, h: String(r.KJ).replace(/^\*/, ''), a: String(r.KK).replace(/^\*/, '')}); return {id: r.KP, home}; });
    const sh = secs.find(s => s.startsWith('Last matches: ' + u.h)) || secs[0], sa = secs.find(s => s.startsWith('Last matches: ' + u.a)) || secs[1];
    hist[u.id] = {h: sh ? take(sh, u.h) : [], a: sa ? take(sa, u.a) : []};
  });
  // 3) córners de todos los partidos que falten
  const need = Object.keys(C).filter(id => C[id].hc === undefined && C[id].ts < Date.now() - 3 * 3600e3);
  await pool(need, 10, statOf);
  console.log('próximos', up.length, '· estadísticas nuevas', need.length, '· en caché', Object.keys(C).length);
  // limpiar caché viejo (más de 13 meses)
  Object.keys(C).forEach(id => { if (C[id].ts && C[id].ts < Date.now() - 400 * 864e5) delete C[id]; });
  fs.writeFileSync('fs-cache.json', JSON.stringify(C));
  // 4) ligas: promedio con lo guardado en los últimos 9 meses
  const done = Object.values(C).filter(x => x.hc != null && x.ac != null && x.hc + x.ac > 0 && x.ts > Date.now() - 270 * 864e5);
  const J = JSON.parse(fs.readFileSync('corners.json', 'utf8'));
  const ids = new Set(J.ligas.map(l => l.lid));
  LIGAS.forEach(L => {
    if (ids.has(L[2])) return;
    const v = done.filter(x => x.lid === L[2]).map(x => x.hc + x.ac); if (v.length < 30) return;
    const pct = k => Math.round(v.filter(x => x > k).length / v.length * 100);
    J.ligas.push({lid: L[2], nombre: L[3], pais: L[4], flag: L[5], temp: 'últ. meses', n: v.length, avg: +mean(v).toFixed(2), o85: pct(8.5), o95: pct(9.5), o105: pct(10.5), o115: pct(11.5), src: 'fs'});
  });
  J.ligas.sort((a, b) => b.avg - a.avg); J.ligas.forEach((l, i) => l.rank = i + 1);
  // 5) partidos próximos con la misma fórmula de corners.js
  const shr = (v, prior, k = 6) => (v.reduce((s, x) => s + x, 0) + prior * k) / (v.length + k);
  const have = new Set(J.partidos.map(p => p.h + '|' + p.a));
  up.forEach(u => {
    if (have.has(u.h + '|' + u.a)) return;
    const lg = done.filter(x => x.lid === u.lid); if (lg.length < 20) return;
    const lh = mean(lg.map(x => x.hc)), la = mean(lg.map(x => x.ac)), lgm = lh + la;
    const hh = (hist[u.id] || {}).h || [], ha = (hist[u.id] || {}).a || [];
    const HG = hh.filter(x => x.home && C[x.id] && C[x.id].hc != null).map(x => C[x.id]), AG = ha.filter(x => !x.home && C[x.id] && C[x.id].hc != null).map(x => C[x.id]);
    if (HG.length < 3 || AG.length < 3) return;
    const hf = shr(HG.map(g => g.hc), lh), hag = shr(HG.map(g => g.ac), la), af = shr(AG.map(g => g.ac), la), aag = shr(AG.map(g => g.hc), lh);
    const proj = (hf + aag) / 2 + (af + hag) / 2, lam = lgm + 0.5 * (proj - lgm);
    const eh = lh + 0.5 * ((hf + aag) / 2 - lh), ea = la + 0.5 * ((af + hag) / 2 - la);
    J.partidos.push({lid: u.lid, gid: 'fs:' + u.id, ts: u.ts, h: u.h, a: u.a, hl: u.hl, al: u.al, lam: +lam.toFixed(2), lgm: +lgm.toFixed(2), eh: +eh.toFixed(1), ea: +ea.toFixed(1),
      hf: +mean(HG.map(g => g.hc)).toFixed(1), hc: +mean(HG.map(g => g.ac)).toFixed(1), af: +mean(AG.map(g => g.ac)).toFixed(1), ac: +mean(AG.map(g => g.hc)).toFixed(1),
      hv: HG.map(g => g.hc + g.ac), av: AG.map(g => g.hc + g.ac), lines: [7.5, 8.5, 9.5, 10.5, 11.5].map(L => [L, Math.round(pOver(L, lam) * 100)]), src: 'fs'});
  });
  fs.writeFileSync('corners.json', JSON.stringify(J));
  console.log('ligas Flashscore en ranking:', J.ligas.filter(l => l.src === 'fs').map(l => `${l.rank}. ${l.nombre} (${l.pais}) ${l.avg} n${l.n}`).join(' | '));
  console.log('partidos Flashscore:', J.partidos.filter(p => p.src === 'fs').length);
})();
