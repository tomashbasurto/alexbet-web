const H={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36','accept':'text/html,application/json'};
(async()=>{
 for (const u of ['https://www.aiscore.com/','https://www.aiscore.com/tournament-spanish-segunda-federacion','https://www.aiscore.com/search?q=segunda%20rfef','https://api.aiscore.com/']){
  try{ const r=await fetch(u,{headers:H}); const t=await r.text(); console.log(u,r.status,t.length);
   const apis=[...new Set((t.match(/https?:\/\/[a-z0-9.-]*aiscore[a-z0-9.-]*\/[A-Za-z0-9_\/.-]{0,60}/g)||[]))].slice(0,25); console.log('  urls', apis.join(' '));
   const tl=[...new Set((t.match(/\/tournament-[a-z0-9-]+\/[a-z0-9]+/g)||[]))].filter(x=>/spain|spanish|segunda|rfef|federacion/i.test(x)).slice(0,10); console.log('  torneos', tl.join(' '));
  }catch(e){console.log(u,'ERR',e.message)} }
})();
