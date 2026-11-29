const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const G=async(u)=>{ try{ const r=await fetch(u,{headers:{'user-agent':UA,'accept':'application/json'}}); const t=await r.text(); let j=null; try{j=JSON.parse(t)}catch(e){} return {s:r.status,t,j}; }catch(e){ return {s:'ERR',t:e.message}; } };
(async()=>{
 const s=await G('https://webws.365scores.com/web/search/?langId=29&query=rfef&appTypeId=5&userCountryId=1');
 const comps=(s.j.competitions||[]).map(c=>c.id+' '+c.name); console.log('365 comps', comps.join(' | '));
 const seg=(s.j.competitions||[]).find(c=>/Segunda/.test(c.name)) ; if(!seg) return;
 const r=await G(`https://webws.365scores.com/web/games/results/?appTypeId=5&langId=29&timezoneName=America/Guayaquil&userCountryId=1&competitions=${seg.id}`);
 const g=(r.j&&r.j.games)||[]; console.log('365 resultados', r.s, g.length, 'paging', JSON.stringify(r.j&&r.j.paging||{}).slice(0,300));
 if(g[0]){ console.log(' ej', g[0].id, g[0].homeCompetitor.name, g[0].awayCompetitor.name, g[0].startTime);
  for(const u of [`https://webws.365scores.com/web/game/stats/?appTypeId=5&langId=29&timezoneName=America/Guayaquil&userCountryId=1&games=${g[0].id}`,`https://webws.365scores.com/web/game/?appTypeId=5&langId=29&timezoneName=America/Guayaquil&userCountryId=1&gameId=${g[0].id}`]){ const x=await G(u); console.log(' 365 stats',x.s,x.t.length,(x.t.match(/.{0,60}(C[oó]rner|Saques de esquina).{0,160}/)||['sin corners'])[0]); } }
 // paginar hacia atrás
 if(r.j&&r.j.paging&&r.j.paging.previousPage){ const p=await G('https://webws.365scores.com'+r.j.paging.previousPage); console.log('365 pag anterior', p.s, ((p.j&&p.j.games)||[]).length, ((p.j&&p.j.games)||[])[0]&&p.j.games[0].startTime); }
})();
