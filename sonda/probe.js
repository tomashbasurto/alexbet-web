const J=async u=>{const r=await fetch(u); return r.ok? r.json():null};
(async()=>{
 const B='https://site.api.espn.com/apis/site/v2/sports/soccer/';
 for(const [lg,d] of [['eng.1','20261226'],['eng.1','20261220'],['esp.1','20261221']]){
  const sb=await J(`${B}${lg}/scoreboard?dates=${d}`); const e=(sb&&sb.events||[])[0]; if(!e){console.log(lg,d,'sin eventos');continue;}
  const s=await J(`${B}${lg}/summary?event=${e.id}`);
  console.log('##',lg,d,e.name,e.status.type.state,'keys',Object.keys(s||{}).join(','));
  console.log('  officials', JSON.stringify((s.gameInfo||{}).officials||null).slice(0,300));
  console.log('  rosters', (s.rosters||[]).map(r=>r.team.displayName+':'+(r.roster||[]).length+' starters '+(r.roster||[]).filter(x=>x.starter).length).join(' | '));
  console.log('  ej roster', JSON.stringify(((s.rosters||[])[0]||{}).roster?.[0]||null).slice(0,300));
 }
})();
