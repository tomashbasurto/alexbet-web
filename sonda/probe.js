const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const G=async(u,h={})=>{ try{ const r=await fetch(u,{headers:{'user-agent':UA,'accept':'*/*',...h}}); const t=await r.text(); return {s:r.status,t}; }catch(e){ return {s:'ERR',t:e.message}; } };
(async()=>{
 // LiveScore: partidos de ayer de Segunda RFEF
 const d=await G('https://prod-public-api.livescore.com/v1/api/app/date/soccer/20261122/-5?MD=1'); const j=JSON.parse(d.t);
 const st=(j.Stages||[]).filter(s=>/Segunda Division RFEF/.test(s.Snm)); console.log('LS grupos',st.length);
 const ev=st.flatMap(s=>s.Events||[]).filter(e=>e.Eps==='FT'); console.log('LS terminados',ev.length, ev[0]&&(ev[0].Eid+' '+ev[0].T1[0].Nm+'-'+ev[0].T2[0].Nm));
 if(ev[0]) for(const u of [`https://prod-public-api.livescore.com/v1/api/app/statistics/soccer/${ev[0].Eid}`,`https://prod-public-api.livescore.com/v1/api/app/scoreboard/soccer/${ev[0].Eid}?locale=en`,`https://prod-cdn-public-api.livescore.com/v1/api/app/statistics/soccer/${ev[0].Eid}`]){ const x=await G(u); console.log('LS',u.split('/app/')[1],x.s,x.t.length,(x.t.match(/.{0,40}[Cc]orner.{0,120}/)||[x.t.slice(0,200)])[0]); }
 // Flashscore: día con ligas españolas
 const H={'x-fsign':'SW9D1eZo'};
 const f=await G('https://global.flashscore.ninja/2/x/feed/f_1_-7_3_en_1',H);
 const blocks=f.t.split('~ZA÷').filter(b=>/^SPAIN: (Segunda|Primera) (RFEF|Federaci)/i.test(b)||/^SPAIN: (Segunda Federaci|Primera Federaci|Segunda RFEF)/i.test(b));
 console.log('FS bloques España baja', blocks.length, blocks.map(b=>b.split('¬')[0]).slice(0,6).join(' | '));
 const ids=blocks.flatMap(b=>(b.match(/~AA÷([A-Za-z0-9]{8})/g)||[]).map(x=>x.slice(4)));
 console.log('FS ids',ids.length);
 if(ids[0]) for(const u of [`https://global.flashscore.ninja/2/x/feed/df_st_1_${ids[0]}`,`https://www.flashscore.com/x/feed/df_st_1_${ids[0]}`]){ const x=await G(u,H); console.log('FS stats',x.s,x.t.length,(x.t.match(/.{0,40}Corner.{0,80}/)||[x.t.slice(0,200)])[0]); }
 // 365Scores búsqueda en español
 const s=await G('https://webws.365scores.com/web/search/?langId=29&query=rfef&appTypeId=5&userCountryId=1'); console.log('365',s.s,s.t.slice(0,400));
})();
