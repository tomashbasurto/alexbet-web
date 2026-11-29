const H={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36','accept':'application/json'};
(async()=>{
 for (const u of ['https://api.sofascore.com/api/v1/search/unique-tournaments?q=Segunda%20RFEF','https://www.sofascore.com/api/v1/search/unique-tournaments?q=Segunda%20RFEF','https://www.fotmob.com/api/allLeagues','https://www.fotmob.com/api/data/allLeagues','https://site.api.espn.com/apis/site/v2/sports/soccer/esp.4/scoreboard','https://site.api.espn.com/apis/site/v2/sports/soccer/esp.3/scoreboard']){
  try{ const r=await fetch(u,{headers:H}); const t=await r.text(); console.log(u, r.status, t.slice(0,300).replace(/\s+/g,' ')); const m=t.match(/[^{}]{0,80}RFEF[^{}]{0,120}/g); if(m) console.log('  RFEF:', m.slice(0,6).join(' || ')); }catch(e){ console.log(u,'ERR',e.message); }
 }})();
