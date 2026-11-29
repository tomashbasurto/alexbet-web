const H={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36','accept':'application/json'};
const J=async u=>{const r=await fetch(u,{headers:H}); const t=await r.text(); let j=null; try{j=JSON.parse(t)}catch(e){} return {s:r.status,j,t};};
(async()=>{
 const l=await J('https://www.fotmob.com/api/data/leagues?id=9138'); console.log('liga',l.s,l.t.length, l.j?Object.keys(l.j).join(','):l.t.slice(0,200));
 const ms=[]; const walk=o=>{ if(Array.isArray(o)) o.forEach(walk); else if(o&&typeof o==='object'){ if(o.status&&o.home&&o.away&&o.id) ms.push(o); Object.values(o).forEach(walk);} }; walk(l.j);
 const fin=ms.filter(m=>m.status.finished); console.log('partidos',ms.length,'terminados',fin.length, JSON.stringify(fin[0]||{}).slice(0,300));
 const mid=fin.length?fin[fin.length-1].id:null;
 for(const u of ['https://www.fotmob.com/api/data/matchDetails?matchId='+mid,'https://www.fotmob.com/api/matchDetails?matchId='+mid]){ const d=await J(u); console.log(u,d.s,d.t.length, (d.t.match(/.{0,100}[Cc]orner.{0,200}/)||['sin corner: '+d.t.slice(0,200)])[0]); }
})();
