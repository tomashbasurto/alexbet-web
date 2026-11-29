const H={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36','accept':'application/json'};
const J=async u=>{const r=await fetch(u,{headers:H}); const t=await r.text(); try{return {s:r.status,j:JSON.parse(t)}}catch(e){return {s:r.status,t:t.slice(0,200)}}};
(async()=>{
 const a=await J('https://www.fotmob.com/api/data/allLeagues'); const s=JSON.stringify(a.j);
 const m=s.match(/\{[^{}]*RFEF[^{}]*\}/g); console.log('RFEF', m&&m.join('\n'));
 const ids=(m||[]).map(x=>JSON.parse(x).id);
 for(const id of ids.slice(0,3)){
  const l=await J('https://www.fotmob.com/api/data/leagues?id='+id); console.log('liga',id,l.s, l.t||Object.keys(l.j||{}).join(','));
  const ms=JSON.stringify(l.j||{}).match(/"id":"?(\d{6,})"?[^{}]*"finished":true/g)||[]; console.log('terminados', ms.length, (ms[0]||'').slice(0,200));
  const mid=ms.length?ms[ms.length-1].match(/\d{6,}/)[0]:null;
  if(mid){ for(const u of ['https://www.fotmob.com/api/data/matchDetails?matchId='+mid,'https://www.fotmob.com/api/matchDetails?matchId='+mid]){ const d=await J(u); const t=JSON.stringify(d.j||d.t||''); console.log(u,d.s,t.length, (t.match(/.{0,80}[Cc]orner.{0,160}/)||[''])[0]); } }
 }})();
