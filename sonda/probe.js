const H={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36','accept':'application/json'};
const J=async u=>{const r=await fetch(u,{headers:H}); const t=await r.text(); let j=null; try{j=JSON.parse(t)}catch(e){} return {s:r.status,j,t};};
(async()=>{
 for (const lid of [9138, 8968, 87, 140]) {
  const l=await J('https://www.fotmob.com/api/data/leagues?id='+lid);
  const ms=[]; const walk=o=>{ if(Array.isArray(o)) o.forEach(walk); else if(o&&typeof o==='object'){ if(o.status&&o.home&&o.away&&o.id) ms.push(o); Object.values(o).forEach(walk);} }; walk(l.j);
  const fin=[...new Map(ms.filter(m=>m.status.finished).map(m=>[m.id,m])).values()];
  console.log('liga',lid,'terminados',fin.length);
  for (const m of [fin[5],fin[Math.floor(fin.length/2)],fin[fin.length-20]].filter(Boolean)) {
   const d=await J('https://www.fotmob.com/api/data/matchDetails?matchId='+m.id);
   const c=d.j&&d.j.content; console.log(' ',m.id,m.home.name,'-',m.away.name,'keys',c?Object.keys(c).join(','):'-', (d.t.match(/.{0,60}"[Cc]orners?".{0,140}/)||['sin corners'])[0]);
  }
 }
})();
