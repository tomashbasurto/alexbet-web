// AlexBet · alertas con la app cerrada (corre en GitHub Actions) -> notificaciones por ntfy.
// Avisa SOLO de partidos en vivo "movidos": goles, córners y tarjetas (fútbol), puntos (NBA) y carreras (MLB) por encima del ritmo normal.
'use strict';
const fs = require('fs');
const TOPIC = (process.env.NTFY_TOPIC || '').trim();
const NTFY = (process.env.NTFY_URL || 'https://ntfy.sh').replace(/\/$/, '');
const API = process.env.ESPN_API || 'https://site.api.espn.com/apis/site/v2/sports';
const SEEN_FILE = process.env.SEEN_FILE || 'alerts-seen.json';
const SLUGS = ['ecu.1','eng.2','ger.2','uefa.champions','uefa.europa','uefa.europa.conf','bra.1','esp.1','eng.1','ita.1','ger.1','fra.1','por.1','tur.1','ned.1','conmebol.libertadores','conmebol.sudamericana','arg.1','col.1','mex.1','usa.1','esp.2','ita.2','fra.2','eng.3','eng.4','eng.5','sco.1','sco.2','bel.1','gre.1','eng.fa','eng.league_cup','eng.trophy','eng.charity','esp.copa_del_rey','esp.super_cup','ita.coppa_italia','ita.super_cup','ger.dfb_pokal','ger.super_cup','fra.coupe_de_france','fra.super_cup','sco.tennents','sco.cis','sco.challenge','ned.cup','ned.supercup','por.taca.portugal','bra.copa_do_brazil','bra.supercopa_do_brazil','bra.camp.paulista','bra.camp.carioca','bra.camp.mineiro','bra.camp.gaucho','arg.copa','arg.supercopa','arg.trofeo_de_la_campeones','col.copa','col.superliga','mex.campeon','usa.open','concacaf.leagues.cup','concacaf.champions','conmebol.recopa','uefa.super_cup','nor.1','swe.1','den.1','aut.1','ned.2','chi.1','per.1','ind.1','aus.1','ksa.1','chn.1','usa.usl.l1','par.1'];
const FAVS = (process.env.FAVORITOS || '').split(',').map(x=>x.trim()).filter(Boolean);
const norm = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const isFav = n => { const x = norm(n); return !!x && FAVS.some(f=>{ const y = norm(f); return y && (x===y || x.includes(y) || y.includes(x)); }); };
const LAM = {corners: 10.2, cards: 4.2, goals: 2.7, nba: 222, mlb: 8.8}; // promedios generales de un partido completo (sin datos por equipo)
const get = async u => { const r = await fetch(u, {headers:{accept:'application/json'}}); if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); };
// Elige las líneas a recomendar: solo avisa si el partido está claramente movido (alguna línea con 70% o más),
// pero recomienda una línea más alta (cerca de 50%, cuota ~1.9-2.1) y otra más arriesgada (cerca de 33%, cuota ~2.8-3.2).
function pickLines(cands){
  if(!cands.some(x=>x.p>=0.70)) return null;
  let main = null, risky = null;
  cands.forEach(x=>{ if(x.p>=0.50) main = x; });
  cands.forEach(x=>{ if(x.p>=0.33 && main && x.L>main.L) risky = x; });
  return main && {L:main.L, p:main.p, rL:risky?risky.L:null, rp:risky?risky.p:null};
}
const cuo = p => (1/p).toFixed(2);
function optTxt(r, u){
  return `Opción: Más de ${r.L} ${u} · modelo ${Math.round(r.p*100)}% · cuota mínima ${cuo(r.p)}` +
    (r.rL!=null ? `\nMás arriesgada: Más de ${r.rL} ${u} · modelo ${Math.round(r.rp*100)}% · cuota mínima ${cuo(r.rp)}` : '') +
    `\nSi la casa paga menos que la cuota mínima, no vale la pena.`;
}
// Tarjetas que faltan según las faltas: ritmo de faltas del partido x tarjetas por falta (las del partido mezcladas con lo normal).
// En promedio hay ~24 faltas y ~4 tarjetas por partido; en el segundo tiempo se sacan algo más.
function cardsRem(min, K, F, lam){
  if(F==null || min<5) return null;
  const T = 90, wF = min/(min+30), fRate = wF*(F/min) + (1-wF)*(24/T), remF = fRate*Math.max(T-min,1);
  const wC = F/(F+30), cpf = wC*(K/Math.max(F,1)) + (1-wC)*((lam||4.2)/24);
  return remF*cpf*(min<45 ? 1.1 : 1.05);
}
function pAtLeast(k, lam){ if(k<=0) return 1; let term = Math.exp(-lam), cdf = term; for(let i=1;i<k;i++){ term *= lam/i; cdf += term; } return Math.max(0, 1-cdf); }
function moved(kind, pos, n, lam, T, remX){
  T = T||90;
  const C = {corners:{r:1.35,n:5,a:15,b:82}, cards:{r:1.5,n:3,a:15,b:82}, goals:{r:1.5,n:3,a:15,b:80}, runs:{r:1.4,n:6,a:3,b:7}}[kind];
  if(!C || pos<C.a || pos>C.b || n==null) return null;
  const exp = lam*pos/T; if(n < C.n || n < C.r*exp) return null;
  const w = pos/(pos+T/3), rate = w*(n/pos) + (1-w)*(lam/T), rem = remX!=null ? remX : rate*(T-pos), cands = [];
  for(let L=Math.floor(n)+0.5; L<=n+(kind==='runs'?15:25); L+=1){ const p = pAtLeast(Math.ceil(L)-n, rem); cands.push({L, p}); }
  const best = pickLines(cands);
  return best && {...best, exp};
}
const normCdf = x => { const t = 1/(1+0.2316419*Math.abs(x)), d = 0.3989423*Math.exp(-x*x/2), p = d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274)))); return x>0 ? 1-p : p; };
function nbaPace(T, e, rem){
  if(e<10 || rem<6) return null;
  const norm = LAM.nba/48; if((T/e)/norm < 1.10) return null;
  const w = e/(e+24), rate = w*(T/e)+(1-w)*norm, mean = T+rate*rem, sd = Math.max(3, 18*Math.sqrt(rem/48)), cands = [];
  for(let L=Math.floor(T)+0.5; L<=mean+40; L+=1){ const p = 1-normCdf((L-mean)/sd); cands.push({L,p}); }
  const best = pickLines(cands);
  return best && {...best, exp:norm*e};
}
const stat = (t, n) => { const it = (t.statistics||[]).find(s=>s.name===n); if(!it) return null; const v = parseFloat(it.displayValue!=null?it.displayValue:it.value); return isNaN(v)?null:v; };
function minuteOf(c){ const dc = String((c.status&&c.status.displayClock)||''); const m = dc.match(/(\d+)/); return m ? parseInt(m[1],10) : null; }
const ymd = d => `${d.getUTCFullYear()}${String(d.getUTCMonth()+1).padStart(2,'0')}${String(d.getUTCDate()).padStart(2,'0')}`;
async function main(){
  const P = await require('./push-send').init().catch(e=>{ console.log('push:', e.message); return null; }); // celulares de los usuarios Premium
  const found = [], errs = [], silent = new Set();
  let seen = {}; try{ seen = JSON.parse(fs.readFileSync(SEEN_FILE,'utf8')); }catch(e){}
  const t = Date.now(); Object.keys(seen).forEach(k=>{ if(t-seen[k] > 12*3600e3) delete seen[k]; });
  // 1) soccer en vivo
  await Promise.all(SLUGS.map(async slug=>{
    try{
      const j = await get(`${API}/soccer/${slug}/scoreboard`);
      for(const ev of (j.events||[])){
        const c = ev.competitions && ev.competitions[0]; if(!c) continue;
        const st0 = (c.status&&c.status.type)||{};
        if(FAVS.length || (P && P.hasFavs)){ // favoritos (tuyos y de los usuarios Premium): empieza, gol, roja, final
          const Hf = c.competitors.find(x=>x.homeAway==='home'), Af = c.competitors.find(x=>x.homeAway==='away');
          const hn = Hf && (Hf.team.displayName||Hf.team.name), an = Af && (Af.team.displayName||Af.team.name);
          if(Hf && Af && (isFav(hn)||isFav(an)||(P && P.wantsFav([hn,an]))) && (st0.state==='in' || st0.state==='post')){
            const fb = 'fb|'+ev.id, first = !seen[fb]; silent.add(fb);
            const hs = parseInt(Hf.score,10)||0, as = parseInt(Af.score,10)||0, vs = `${hn} ${hs}-${as} ${an}`, cand = [];
            if(st0.state==='in'){
              const min = minuteOf(c), early = min!=null && min<=6;
              if(early) cand.push({id:'fko|'+ev.id, fresh:true, title:`Empezó: ${hn} vs ${an}`, msg:'Ya se está jugando. Abre AlexBet > En vivo.'});
              if(hs+as>0) cand.push({id:`fgoal|${ev.id}|${hs}-${as}`, fresh:early, title:`¡Gol! ${vs}`, msg:min!=null?`Minuto ${min}'`:'Gol'});
              try{ const s2 = await get(`${API}/soccer/${slug}/summary?event=${ev.id}`), T2 = (s2.boxscore&&s2.boxscore.teams)||[];
                const red = T2.reduce((a,t2)=>a+(stat(t2,'redCards')||0),0); if(red>0) cand.push({id:`fred|${ev.id}|${red}`, fresh:early, title:`Tarjeta roja · ${vs}`, msg:min!=null?`Minuto ${min}'`:'Roja'}); }catch(e){}
            } else if(Date.now()-Date.parse(ev.date) < 8*3600e3) cand.push({id:'ffin|'+ev.id, fresh:false, title:`Final: ${vs}`, msg:'Partido terminado'});
            for(const it of cand){ if(seen[it.id]) continue; if(first && !it.fresh){ silent.add(it.id); continue; } found.push({id:it.id, title:it.title, msg:it.msg||' ', tags:'star', prio:4, tipo:'fav', teams:[hn,an], mine:isFav(hn)||isFav(an)}); }
          }
        }
        if(st0.state==='pre'){ // alineación confirmada (partidos que empiezan en menos de 90 min)
          const t0 = Date.parse(ev.date), dt = t0-Date.now(); if(!(dt<90*60e3 && dt>-10*60e3)) continue;
          const H0 = c.competitors.find(x=>x.homeAway==='home'), A0 = c.competitors.find(x=>x.homeAway==='away'); if(!H0||!A0) continue;
          const s2 = await get(`${API}/soccer/${slug}/summary?event=${ev.id}`), R = s2.rosters;
          if(!Array.isArray(R) || R.length<2 || R.filter(r=>(r.roster||[]).filter(p=>p.starter).length>=9).length<2) continue;
          const fm = R.map(r=>r.formation).filter(Boolean).join(' vs '), hora = new Date(t0).toLocaleTimeString('es-EC',{hour:'2-digit',minute:'2-digit',timeZone:'America/Guayaquil'});
          found.push({id:`lu|${ev.id}`, tipo:'alineacion', title:'Alineación confirmada', msg:`${H0.team.displayName||H0.team.name} vs ${A0.team.displayName||A0.team.name} · ${hora} (Ecuador)${fm?'\nFormaciones: '+fm:''}\nAbre AlexBet para ver la alineación.`, tags:'clipboard', prio:3});
          continue;
        }
        const st = (c.status&&c.status.type)||{}; if(st.state!=='in' || /HALF/i.test(st.name||'') && !/FIRST|SECOND/i.test(st.name||'')) continue;
        const H = c.competitors.find(x=>x.homeAway==='home'), A = c.competitors.find(x=>x.homeAway==='away'); if(!H||!A) continue;
        const min = minuteOf(c); if(min==null) continue;
        const s = await get(`${API}/soccer/${slug}/summary?event=${ev.id}`);
        const T = (s.boxscore && s.boxscore.teams) || []; if(T.length<2) continue;
        const th = T.find(t=>t.homeAway==='home')||T[0], ta = T.find(t=>t.homeAway==='away')||T[1];
        const hn = H.team.displayName||H.team.name, an = A.team.displayName||A.team.name, vs = `${hn} ${H.score}-${A.score} ${an} · ${min}'`;
        const ch = stat(th,'wonCorners'), ca = stat(ta,'wonCorners');
        if(ch!=null && ca!=null){ const C = ch+ca, r = moved('corners', min, C, LAM.corners);
          if(r) found.push({id:`corn|${ev.id}|${r.L}`, title:'Partido movido · córners', msg:`${vs}\n${C} córners (lo normal: ${r.exp.toFixed(1)}). ${optTxt(r,'córners')} (est.)`, tags:'soccer,fire', prio:4}); }
        const G = (parseInt(H.score,10)||0)+(parseInt(A.score,10)||0), rg = moved('goals', min, G, LAM.goals);
        if(rg) found.push({id:`goal|${ev.id}|${rg.L}`, title:'Partido movido · goles', msg:`${vs}\n${G} goles (lo normal: ${rg.exp.toFixed(1)}). ${optTxt(rg,'goles')} (est.)`, tags:'soccer,fire', prio:4});
        const yh = stat(th,'yellowCards'), ya = stat(ta,'yellowCards');
        if(yh!=null && ya!=null){ const K = yh+ya+(stat(th,'redCards')||0)+(stat(ta,'redCards')||0), fh = stat(th,'foulsCommitted'), fa = stat(ta,'foulsCommitted'), r = moved('cards', min, K, LAM.cards, 90, cardsRem(min, K, (fh!=null&&fa!=null)?fh+fa:null, LAM.cards));
          if(r) found.push({id:`card|${ev.id}|${r.L}`, title:'Partido movido · tarjetas', msg:`${vs}\n${K} tarjetas (lo normal: ${r.exp.toFixed(1)}). ${optTxt(r,'tarjetas')} (est.)`, tags:'soccer,warning', prio:4}); }
      }
    }catch(e){ errs.push(slug+': '+e.message); }
  }));
  // 1b) NBA y MLB en vivo (ritmo de puntos / carreras)
  for(const f of ['basketball/nba','baseball/mlb']){
    try{
      const j = await get(`${API}/${f}/scoreboard`);
      for(const ev of (j.events||[])){
        const c = ev.competitions && ev.competitions[0]; if(!c) continue; const st = (c.status&&c.status.type)||{}; if(st.state!=='in') continue;
        const H = c.competitors.find(x=>x.homeAway==='home'), A = c.competitors.find(x=>x.homeAway==='away'); if(!H||!A) continue;
        const hn = H.team.displayName||H.team.name, an = A.team.displayName||A.team.name, hs = parseInt(H.score,10)||0, as = parseInt(A.score,10)||0, T = hs+as;
        if(f.startsWith('basketball')){
          const per = (c.status&&c.status.period)||0; if(per<1||per>4) continue;
          const cm = String((c.status&&c.status.displayClock)||'').match(/^(\d+):(\d+)/); const left = cm ? parseInt(cm[1],10)+parseInt(cm[2],10)/60 : 0;
          const rem = (4-per)*12+left, r = nbaPace(T, 48-rem, rem);
          if(r) found.push({id:`nba|${ev.id}|${r.L}`, title:'Partido movido · puntos (NBA)', msg:`${hn} ${hs}-${as} ${an} · Q${per} ${c.status.displayClock}\n${T} puntos en ${(48-rem).toFixed(0)} min (ritmo normal: ${r.exp.toFixed(0)}). ${optTxt(r,'puntos')} (est.)`, tags:'basketball,fire', prio:4});
        } else {
          const d = String(st.detail||st.shortDetail||''), mm = d.match(/(top|bot\w*|mid\w*|end)\s*(?:of\s*the\s*)?(\d+)/i); if(!mm) continue;
          const k = mm[1].toLowerCase(), n = parseInt(mm[2],10), el = k==='top' ? 2*(n-1) : (k.startsWith('bot')||k.startsWith('mid')) ? 2*(n-1)+1 : 2*n;
          const r = moved('runs', el/2, T, LAM.mlb, 9);
          if(r) found.push({id:`mlb|${ev.id}|${r.L}`, title:'Partido movido · carreras (MLB)', msg:`${hn} ${hs}-${as} ${an} · ${d}\n${T} carreras (lo normal: ${r.exp.toFixed(1)}). ${optTxt(r,'carreras')} (est.)`, tags:'baseball,fire', prio:4});
        }
      }
    }catch(e){ errs.push(f+': '+e.message); }
  }
  silent.forEach(id=>{ seen[id] = t; });
  let sent = 0;
  for(const a of found){
    if(seen[a.id]) continue;
    const tipo = a.tipo || 'movido';
    // celulares de los usuarios Premium (cada uno según lo que eligió)
    if(P){ try{ await P.notify(tipo, a.title, a.msg, {teams:a.teams, tag:a.id}); }catch(e){ errs.push('push '+e.message); } }
    // tu canal de ntfy (los favoritos solo si son tuyos)
    if(tipo==='fav' && !a.mine){ seen[a.id] = t; continue; }
    if(!TOPIC){ console.log('[sin NTFY_TOPIC] '+a.title+' :: '+a.msg.replace(/\n/g,' | ')); seen[a.id] = t; continue; }
    const r = await fetch(NTFY, {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({topic:TOPIC, title:a.title, message:a.msg, tags:a.tags.split(','), priority:a.prio})});
    if(r.ok){ seen[a.id] = t; sent++; } else { errs.push('ntfy HTTP '+r.status); if(P) seen[a.id] = t; }
  }
  // v50 · aviso de fin de prueba (entre 10:00 y 20:00 de Ecuador), con el acierto real de los últimos 15 días
  const hEC = (new Date().getUTCHours() + 19) % 24;
  if(P && hEC>=10 && hEC<20){ try{
    const H = JSON.parse(fs.readFileSync('historial.json','utf8')), lim = Date.now()-15*864e5, R = (H.picks||[]).filter(p=>p.ts>=lim && (p.res===0||p.res===1));
    const ok = R.filter(p=>p.res===1).length, pct = R.length ? Math.round(ok/R.length*100) : 0, dato = R.length ? `En estos 15 días AlexBet acertó ${ok} de ${R.length} sugerencias (${pct}%).` : '';
    await P.finPrueba(dl => dl===1
      ? {title:'⏰ Hoy termina tu prueba de AlexBet', body:`${dato} Activa Premium hoy para seguir con todos los pronósticos, estadísticas y alertas.`}
      : {title:`⏳ Te quedan ${dl} días de prueba en AlexBet`, body:`${dato} Activa Premium para no perder los pronósticos, estadísticas y alertas.`});
  }catch(e){ console.log('fin de prueba:', e.message); } }
  if(P){ const S = P.stats(); console.log(`push: enviadas ${S.sent}${S.dead?' · celulares dados de baja '+S.dead:''}`); }
  fs.writeFileSync(SEEN_FILE, JSON.stringify(seen));
  console.log(`Alertas encontradas: ${found.length} · enviadas: ${sent}${errs.length?' · avisos: '+errs.slice(0,5).join(' | '):''}`);
}
main().catch(e=>{ console.error(e); process.exit(1); });
