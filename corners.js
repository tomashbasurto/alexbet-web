// v68 · Córners: ranking de ligas y partidos próximos en las ligas con más córners.
// Prueba con 12.700 partidos (jul 2025 – nov 2026): lo que más pesa es la LIGA; la racha del equipo ayuda poco (se usa a la mitad).
// Probabilidad: total ~ normal con varianza 1.4 × esperado (calibrado: dice 62% → salió 62%; dice 72% → salió 74%).
const fs = require('fs');
const B = 'https://site.api.espn.com/apis/site/v2/sports/soccer/';
const LIGAS = {
  'sco.1': ['Premiership', 'Escocia', '🏴󠁧󠁢󠁳󠁣󠁴󠁿'], 'sco.2': ['Championship', 'Escocia', '🏴󠁧󠁢󠁳󠁣󠁴󠁿'],
  'ger.2': ['2. Bundesliga', 'Alemania', '🇩🇪'], 'ger.1': ['Bundesliga', 'Alemania', '🇩🇪'],
  'ned.2': ['Eerste Divisie', 'Países Bajos', '🇳🇱'], 'ned.1': ['Eredivisie', 'Países Bajos', '🇳🇱'],
  'nor.1': ['Eliteserien', 'Noruega', '🇳🇴'], 'swe.1': ['Allsvenskan', 'Suecia', '🇸🇪'], 'den.1': ['Superliga', 'Dinamarca', '🇩🇰'],
  'sui.1': ['Super League', 'Suiza', '🇨🇭'], 'aut.1': ['Bundesliga', 'Austria', '🇦🇹'], 'bel.1': ['Pro League', 'Bélgica', '🇧🇪'],
  'eng.1': ['Premier League', 'Inglaterra', '🏴󠁧󠁢󠁥󠁮󠁧󠁿'], 'eng.2': ['Championship', 'Inglaterra', '🏴󠁧󠁢󠁥󠁮󠁧󠁿'], 'eng.3': ['League One', 'Inglaterra', '🏴󠁧󠁢󠁥󠁮󠁧󠁿'], 'eng.4': ['League Two', 'Inglaterra', '🏴󠁧󠁢󠁥󠁮󠁧󠁿'],
  'esp.1': ['LaLiga', 'España', '🇪🇸'], 'esp.2': ['LaLiga 2', 'España', '🇪🇸'], 'ita.1': ['Serie A', 'Italia', '🇮🇹'], 'ita.2': ['Serie B', 'Italia', '🇮🇹'],
  'fra.1': ['Ligue 1', 'Francia', '🇫🇷'], 'fra.2': ['Ligue 2', 'Francia', '🇫🇷'], 'por.1': ['Liga Portugal', 'Portugal', '🇵🇹'],
  'tur.1': ['Süper Lig', 'Turquía', '🇹🇷'], 'gre.1': ['Super League', 'Grecia', '🇬🇷'],
  'mex.1': ['Liga MX', 'México', '🇲🇽'], 'usa.1': ['MLS', 'EE. UU.', '🇺🇸'], 'bra.1': ['Brasileirão', 'Brasil', '🇧🇷'], 'bra.2': ['Série B', 'Brasil', '🇧🇷'],
  'arg.1': ['Liga Profesional', 'Argentina', '🇦🇷'], 'ind.1': ['Superliga', 'India', '🇮🇳'], 'aus.1': ['A-League', 'Australia', '🇦🇺'], 'ksa.1': ['Liga Saudí', 'Arabia Saudita', '🇸🇦'], 'chn.1': ['Superliga', 'China', '🇨🇳'], 'usa.usl.l1': ['USL League One', 'EE. UU.', '🇺🇸'], 'par.1': ['Primera', 'Paraguay', '🇵🇾'], 'col.1': ['Primera A', 'Colombia', '🇨🇴'], 'ecu.1': ['LigaPro', 'Ecuador', '🇪🇨'], 'chi.1': ['Primera', 'Chile', '🇨🇱'], 'per.1': ['Liga 1', 'Perú', '🇵🇪'],
  'uefa.champions': ['Champions League', 'Europa', '🇪🇺'], 'uefa.europa': ['Europa League', 'Europa', '🇪🇺'], 'uefa.europa.conf': ['Conference League', 'Europa', '🇪🇺'],
  'conmebol.libertadores': ['Libertadores', 'Sudamérica', '🌎'], 'conmebol.sudamericana': ['Sudamericana', 'Sudamérica', '🌎']
};
const CAL = l => /^(nor|swe|arg|bra|col|ecu|usa|chi|per|chn|par|conmebol)\./.test(l);
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');
const now = new Date(), ecu = new Date(now - 5 * 3600e3);
const season = (l, d) => CAL(l) ? d.slice(0, 4) : (d.slice(5, 7) >= '07' ? d.slice(0, 4) : String(+d.slice(0, 4) - 1));
const curSeason = l => season(l, ecu.toISOString().slice(0, 10));
const months = []; for (let d = new Date(Date.UTC(ecu.getUTCFullYear() - 1, ecu.getUTCMonth(), 1)); d <= ecu; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) months.push(ymd(d).slice(0, 6));
const J = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) {} await new Promise(r => setTimeout(r, 800)); } return null; };
const nc = x => 0.5 * (1 + erf(x / Math.SQRT2));
function erf(x) { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; }
const pOver = (L, lam) => 1 - nc((L - lam) / Math.sqrt(1.4 * lam));
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;

(async () => {
  const games = [], up = [], seen = new Set(), all = [];
  const lids = Object.keys(LIGAS);
  for (let i = 0; i < lids.length; i += 6) await Promise.all(lids.slice(i, i + 6).map(async lid => {
    const res = await Promise.all(months.map(m => J(`${B}${lid}/scoreboard?dates=${m}&limit=500`)));
    const days = [0, 1, 2].map(k => ymd(new Date(+ecu + k * 864e5)));
    const nxt = await Promise.all(days.map(d => J(`${B}${lid}/scoreboard?dates=${d}`)));
    res.concat(nxt).forEach(j => (j && j.events || []).forEach(e => {
      const c = e.competitions[0]; if (!c || seen.has(e.id)) return; seen.add(e.id);
      const T = {}; c.competitors.forEach(t => { const st = {}; (t.statistics || []).forEach(s => st[s.name] = s.displayValue);
        const nv = k => st[k] != null && st[k] !== '' && !isNaN(+st[k]) ? +st[k] : null;
        T[t.homeAway] = {n: t.team.displayName, id: t.team.id, logo: t.team.logo || '', c: nv('wonCorners'), f: nv('foulsCommitted'), s: nv('totalShots'), t: nv('shotsOnTarget') != null ? nv('shotsOnTarget') : nv('shotsOnGoal'), y: nv('yellowCards') == null ? null : nv('yellowCards') + (nv('redCards') || 0), o: nv('offsides'), g: t.score != null && t.score !== '' && !isNaN(+t.score) ? +t.score : null}; });
      if (!T.home || !T.away) return;
      const st = c.status.type.state;
      if (st === 'post' && T.home.c != null && T.away.c != null && T.home.c + T.away.c > 0) games.push({lid, d: e.date.slice(0, 10), h: T.home, a: T.away, hc: T.home.c, ac: T.away.c});
      if (st === 'post') all.push({lid, d: e.date.slice(0, 10), h: T.home, a: T.away});
      else if (st === 'pre' && Date.parse(e.date) > Date.now()) up.push({lid, gid: e.id, ts: Date.parse(e.date), h: T.home, a: T.away});
    }));
  }));
  games.sort((x, y) => x.d < y.d ? -1 : 1);
  // ranking de ligas: temporada actual (mín. 40 partidos)
  const ligas = [];
  for (const lid of lids) {
    const cur = games.filter(g => g.lid === lid && season(lid, g.d) === curSeason(lid)), v = cur.map(g => g.hc + g.ac);
    if (v.length < 40) continue;
    const pct = L => Math.round(v.filter(x => x > L).length / v.length * 100);
    ligas.push({lid, nombre: LIGAS[lid][0], pais: LIGAS[lid][1], flag: LIGAS[lid][2], temp: curSeason(lid), n: v.length, avg: +mean(v).toFixed(2), o85: pct(8.5), o95: pct(9.5), o105: pct(10.5), o115: pct(11.5)});
  }
  ligas.sort((a, b) => b.avg - a.avg); ligas.forEach((l, i) => l.rank = i + 1);
  // partidos próximos
  const sh = (v, prior, k = 6) => (v.reduce((s, x) => s + x, 0) + prior * k) / (v.length + k);
  const partidos = [];
  up.forEach(u => {
    const lg = games.filter(g => g.lid === u.lid), cur = lg.filter(g => season(u.lid, g.d) === curSeason(u.lid));
    const base = cur.length >= 60 ? cur : lg.slice(-Math.max(120, cur.length));
    if (base.length < 40) return;
    const lh = mean(base.map(g => g.hc)), la = mean(base.map(g => g.ac)), lgm = lh + la;
    const H = lg.filter(g => g.h.id === u.h.id).slice(-10), A = lg.filter(g => g.a.id === u.a.id).slice(-10);
    if (H.length < 3 || A.length < 3) return;
    const hf = sh(H.map(g => g.hc), lh), hag = sh(H.map(g => g.ac), la), af = sh(A.map(g => g.ac), la), aag = sh(A.map(g => g.hc), lh);
    const proj = (hf + aag) / 2 + (af + hag) / 2, lam = lgm + 0.5 * (proj - lgm);
    const eh = lh + 0.5 * ((hf + aag) / 2 - lh), ea = la + 0.5 * ((af + hag) / 2 - la);
    const p = L => Math.round(pOver(L, lam) * 100);
    const lines = [7.5, 8.5, 9.5, 10.5, 11.5].map(L => [L, p(L)]);
    partidos.push({lid: u.lid, gid: u.gid, ts: u.ts, h: u.h.n, a: u.a.n, hl: u.h.logo, al: u.a.logo, lam: +lam.toFixed(2), lgm: +lgm.toFixed(2), eh: +eh.toFixed(1), ea: +ea.toFixed(1),
      hf: +mean(H.map(g => g.hc)).toFixed(1), hc: +mean(H.map(g => g.ac)).toFixed(1), af: +mean(A.map(g => g.ac)).toFixed(1), ac: +mean(A.map(g => g.hc)).toFixed(1),
      hv: H.map(g => g.hc + g.ac), av: A.map(g => g.hc + g.ac), lines});
  });
  partidos.sort((a, b) => b.lam - a.lam);
  const out = {upd: Date.now(), ligas, partidos, nota: 'Córners por partido de ESPN. Ranking: temporada actual, mínimo 40 partidos.'};
  fs.writeFileSync('corners.json', JSON.stringify(out));
  console.log('partidos jugados', games.length, '· ligas', ligas.length, '· próximos', partidos.length);
  console.log(ligas.slice(0, 8).map(l => `${l.rank}. ${l.nombre} (${l.pais}) ${l.avg}`).join(' | '));
  // v84 · el mismo análisis para faltas, remates totales y remates al arco (mercados.json)
  all.sort((x, y) => x.d < y.d ? -1 : 1);
  const MK = {fo: {k: 'f', nombre: 'Faltas', L: [22.5, 24.5, 26.5, 28.5]}, sh: {k: 's', nombre: 'Remates totales', L: [24.5, 26.5, 28.5, 30.5]}, so: {k: 't', nombre: 'Remates al arco', L: [7.5, 8.5, 9.5, 10.5]}, ca: {k: 'y', nombre: 'Tarjetas', L: [3.5, 4.5, 5.5, 6.5], z: true, st: r => r[4] == null ? null : r[4] + (r[5] || 0)}, of: {k: 'o', nombre: 'Fueras de juego', L: [2.5, 3.5, 4.5, 5.5], z: true, st: r => r[8]}, go: {k: 'g', nombre: 'Goles', L: [1.5, 2.5, 3.5, 4.5], z: true, ln: [0.5, 1.5, 2.5, 3.5, 4.5]}};
  let SF = {}; try { SF = JSON.parse(fs.readFileSync('stats-futbol.json', 'utf8')).ev || {}; } catch (e) {}
  let LGm = {}; try { const t = fs.readFileSync('estadisticas.js', 'utf8').match(/const LG = (\{[^\n]*\});/); LGm = Function('return ' + t[1])(); } catch (e) {}
  const stG = f => Object.values(SF).map(r => { const lid = r[8] || LGm[r[1]]; if (!lid || !LIGAS[lid] || !Array.isArray(r[6]) || !Array.isArray(r[7])) return null;
    const x = f(r[6]), y = f(r[7]); if (x == null || y == null || !(r[6][3] || r[7][3])) return null;
    return {lid, d: new Date(r[0]).toISOString().slice(0, 10), h: {id: String(r[2])}, a: {id: String(r[3])}, hc: x, ac: y}; }).filter(Boolean).sort((a, b) => a.d < b.d ? -1 : 1);
  const M = {upd: Date.now(), nota: 'Estadísticas por partido de ESPN. Ranking: temporada actual, mínimo 40 partidos.'};
  for (const [mk, cfg] of Object.entries(MK)) {
    // tarjetas y fueras de juego no vienen en el calendario de ESPN: salen de stats-futbol.json (resumen de cada partido)
    const k = cfg.k, G = cfg.st ? stG(cfg.st) : all.filter(g => g.h[k] != null && g.a[k] != null && (cfg.z ? (g.h.s || 0) + (g.a.s || 0) > 0 : g.h[k] + g.a[k] > 0)).map(g => ({lid: g.lid, d: g.d, h: g.h, a: g.a, hc: g.h[k], ac: g.a[k]}));
    // dispersión real dentro de cada liga (varianza / media del total), para que el % salga calibrado
    const rat = []; for (const lid of lids) { const v = G.filter(g => g.lid === lid).map(g => g.hc + g.ac); if (v.length < 60) continue; const m = mean(v), va = mean(v.map(x => (x - m) ** 2)); rat.push(va / m); }
    const disp = rat.length ? +Math.max(1, mean(rat) * 0.85).toFixed(2) : 1.4; // ~15% de la varianza la explica el modelo
    const pO = cfg.z ? (L, lam) => { const r = disp > 1.02 ? lam / (disp - 1) : 1e6; let c = 0, p = Math.pow(r / (r + lam), r); for (let x = 0; x <= Math.floor(L); x++) { c += p; p *= (x + r) / (x + 1) * (lam / (r + lam)); } return 1 - c; } : (L, lam) => 1 - nc((L - lam) / Math.sqrt(disp * lam));
    const lg2 = [];
    for (const lid of lids) {
      const v = G.filter(g => g.lid === lid && season(lid, g.d) === curSeason(lid)).map(g => g.hc + g.ac); if (v.length < 40) continue;
      const pct = L => Math.round(v.filter(x => x > L).length / v.length * 100);
      const cu = G.filter(g => g.lid === lid && season(lid, g.d) === curSeason(lid));
      lg2.push({lid, nombre: LIGAS[lid][0], pais: LIGAS[lid][1], flag: LIGAS[lid][2], temp: curSeason(lid), n: v.length, avg: +mean(v).toFixed(2), o: cfg.L.map(L => [L, pct(L)]), ...(mk === 'go' ? {btts: Math.round(cu.filter(g => g.hc > 0 && g.ac > 0).length / cu.length * 100)} : {})});
    }
    lg2.sort((a, b) => b.avg - a.avg); lg2.forEach((l, i) => l.rank = i + 1);
    const pr = [];
    const model = (lid, hid, aid, before) => {
      const lg = G.filter(g => g.lid === lid && (!before || g.d < before)), cur = lg.filter(g => season(lid, g.d) === season(lid, before || ecu.toISOString().slice(0, 10)));
      const base = cur.length >= 60 ? cur : lg.slice(-Math.max(120, cur.length)); if (base.length < 40) return null;
      const lh = mean(base.map(g => g.hc)), la = mean(base.map(g => g.ac)), lgm = lh + la;
      const H = lg.filter(g => g.h.id === hid).slice(-10), A = lg.filter(g => g.a.id === aid).slice(-10); if (H.length < 3 || A.length < 3) return null;
      const hf = sh(H.map(g => g.hc), lh), hag = sh(H.map(g => g.ac), la), af = sh(A.map(g => g.ac), la), aag = sh(A.map(g => g.hc), lh);
      const proj = (hf + aag) / 2 + (af + hag) / 2, lam = lgm + 0.5 * (proj - lgm);
      return {lam, lgm, eh: lh + 0.5 * ((hf + aag) / 2 - lh), ea: la + 0.5 * ((af + hag) / 2 - la), H, A};
    };
    // prueba con los partidos de los últimos 60 días (solo con datos anteriores a cada partido)
    const lim = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10), bk = {};
    // 1ª pasada: si el modelo queda corto o largo en promedio (pasa con fueras de juego), se corrige con un factor
    const BT = G.filter(g => g.d >= lim).map(g => ({g, r: model(g.lid, g.h.id, g.a.id, g.d)})).filter(x => x.r);
    const adj = BT.length >= 200 ? Math.min(1.2, Math.max(0.85, BT.reduce((t, x) => t + x.g.hc + x.g.ac, 0) / BT.reduce((t, x) => t + x.r.lam, 0))) : 1;
    BT.forEach(({g, r}) => { const lam = r.lam * adj, L = Math.floor(lam) + 0.5; [L - 1, L, L + 1].forEach(x => { const q = pO(x, lam), b = Math.min(9, Math.floor(q * 10)); (bk[b] = bk[b] || [0, 0, 0])[0]++; bk[b][1] += q; bk[b][2] += (g.hc + g.ac > x) ? 1 : 0; }); });
    const cal = Object.entries(bk).filter(([, v]) => v[0] >= 30).map(([b, v]) => [Math.round(v[1] / v[0] * 100), Math.round(v[2] / v[0] * 100), v[0]]);
    up.forEach(u => {
      const r = model(u.lid, u.h.id, u.a.id); if (!r) return; r.lam *= adj; r.eh *= adj; r.ea *= adj;
      const c = Math.floor(r.lam) + 0.5, lines = (cfg.ln || [c - 2, c - 1, c, c + 1, c + 2]).filter(x => x > 0).map(L => [L, Math.round(pO(L, r.lam) * 100)]);
      pr.push({lid: u.lid, gid: u.gid, ts: u.ts, h: u.h.n, a: u.a.n, hl: u.h.logo, al: u.a.logo, lam: +r.lam.toFixed(2), lgm: +r.lgm.toFixed(2), eh: +r.eh.toFixed(1), ea: +r.ea.toFixed(1),
        hf: +mean(r.H.map(g => g.hc)).toFixed(1), hc: +mean(r.H.map(g => g.ac)).toFixed(1), af: +mean(r.A.map(g => g.ac)).toFixed(1), ac: +mean(r.A.map(g => g.hc)).toFixed(1),
        hv: r.H.map(g => g.hc + g.ac), av: r.A.map(g => g.hc + g.ac), lines});
    });
    M[mk] = {nombre: cfg.nombre, disp, adj: +adj.toFixed(3), cal, ligas: lg2, partidos: pr};
    console.log(`${cfg.nombre}: ajuste ${adj.toFixed(3)} · jugados ${G.length} · ligas ${lg2.length} · próximos ${pr.length} · dispersión ${disp} · calibración (dice→salió, n) ${cal.map(x => x.join('→').replace(/→(\d+)$/, ' n$1')).join(' | ')}`);
    console.log('  top: ' + lg2.slice(0, 8).map(l => `${l.rank}. ${l.nombre} (${l.pais}) ${l.avg}`).join(' | '));
  }
  fs.writeFileSync('mercados.json', JSON.stringify(M));
})();
