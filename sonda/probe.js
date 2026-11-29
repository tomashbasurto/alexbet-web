const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const G=async(u,h={})=>{ try{ const r=await fetch(u,{headers:{'user-agent':UA,'accept':'application/json,text/plain,*/*',...h}}); const t=await r.text(); return {s:r.status,t}; }catch(e){ return {s:'ERR',t:e.message}; } };
const show=(n,x,re)=>{ const m=re? (x.t.match(re)||[]).slice(0,5).join(' || ') : x.t.slice(0,250); console.log('##',n,x.s,x.t.length,'::',m.replace(/\s+/g,' ').slice(0,700)); };
(async()=>{
 // 365Scores
 let x=await G('https://webws.365scores.com/web/search/?langId=14&query=segunda%20rfef&appTypeId=5'); show('365 search',x,/"id":\d+,"countryId":\d+,"sportId":1,"name":"[^"]+"/g);
 x=await G('https://webws.365scores.com/web/competitions/?appTypeId=5&langId=14&sports=1&countries=2'); show('365 comps ESP',x,/"id":\d+,"countryId":\d+,"sportId":1,"name":"[^"]*(RFEF|Federa|Segunda)[^"]*"/g);
 // LiveScore
 x=await G('https://prod-public-api.livescore.com/v1/api/app/date/soccer/20261129/-5?MD=1'); show('livescore fecha',x,/"Snm":"[^"]*(RFEF|Federa|Segunda)[^"]*"/g);
 // Flashscore
 x=await G('https://www.flashscore.com/x/feed/f_1_0_3_en_1',{'x-fsign':'SW9D1eZo'}); show('flashscore feed',x);
 x=await G('https://global.flashscore.ninja/2/x/feed/f_1_0_3_en_1',{'x-fsign':'SW9D1eZo'}); show('flashscore ninja',x);
 // API-Football (necesita clave)
 x=await G('https://v3.football.api-sports.io/status'); show('api-football',x);
 // FootyStats
 x=await G('https://api.football-data-api.com/league-list?key=example'); show('footystats ejemplo',x);
 // football-data.co.uk (CSV con córners)
 x=await G('https://www.football-data.co.uk/mmz4281/2627/SP2.csv'); show('fd.co.uk SP2',x);
 x=await G('https://www.football-data.co.uk/new/ARG.csv'); show('fd.co.uk ARG',x);
 // Sofascore por otro dominio
 x=await G('https://api.sofascore.app/api/v1/sport/football/scheduled-events/2026-11-29'); show('sofascore app',x);
 x=await G('https://www.sofascore.com/api/v1/sport/football/scheduled-events/2026-11-29',{'referer':'https://www.sofascore.com/'}); show('sofascore web',x);
 // Besoccer
 x=await G('https://www.besoccer.com/competition/table/segunda_division_rfef'); show('besoccer',x,/[Cc]orner[^<]{0,80}/g);
})();
