const H={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36','accept':'application/json'};
(async()=>{
 const r=await fetch('https://www.fotmob.com/api/data/allLeagues',{headers:H}); const j=await r.json();
 const all=[]; const walk=o=>{ if(Array.isArray(o)) o.forEach(walk); else if(o&&typeof o==='object'){ if(o.id&&o.name&&o.pageUrl) all.push(o); Object.values(o).forEach(walk);} }; walk(j);
 console.log('total', all.length); console.log('ESP', all.filter(x=>x.ccode==='ESP'||/spain|espa|rfef|segunda|primera/i.test(x.name+x.pageUrl)).map(x=>x.id+' '+x.name+' '+x.ccode).join(' | '));
})();
