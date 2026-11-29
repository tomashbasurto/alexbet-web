// Flashscore (feed público de su web): córners de los últimos 8 días en ligas que ESPN no tiene con córners
const fs=require('fs'); const H={'x-fsign':'SW9D1eZo','user-agent':'Mozilla/5.0'};
const G=async u=>{ for(let i=0;i<3;i++){ try{ const r=await fetch(u,{headers:H}); if(r.ok) return await r.text(); }catch(e){} await new Promise(r=>setTimeout(r,700)); } return ''; };
const WANT=/^(SPAIN: (Primera|Segunda) RFEF|SPAIN: Tercera|URUGUAY: |ARGENTINA: Primera Nacional|JAPAN: J1|JAPAN: J2|SOUTH KOREA: K League 1|GUATEMALA: |HONDURAS: |COSTA RICA: |EL SALVADOR: |ENGLAND: National League|BOLIVIA: |VENEZUELA: |ECUADOR: Liga Pro|PORTUGAL: Liga Portugal 2|POLAND: Ekstraklasa|CZECH REPUBLIC: Chance|SWITZERLAND: Super League|ROMANIA: Superliga|CROATIA: HNL|SERBIA: Mozzart|UKRAINE: Premier)/;
(async()=>{
  const out=[];
  for(let d=-7; d<=0; d++){
    const t=await G(`https://global.flashscore.ninja/2/x/feed/f_1_${d}_3_en_1`);
    const blocks=t.split('~ZA÷').slice(1);
    const todo=[];
    blocks.forEach(b=>{ const lg=b.split('¬')[0]; if(!WANT.test(lg)) return;
      b.split('~AA÷').slice(1).forEach(m=>{ const id=m.slice(0,8), f={}; m.split('¬').forEach(kv=>{ const [k,v]=kv.split('÷'); f[k]=v; }); if(f.AB==='3') todo.push({lg:lg.replace(/ - Group \d+| - (Apertura|Clausura|Relegation|Championship).*$/,''),grp:lg,id,h:f.AE,a:f.AF,hg:+f.AG,ag:+f.AH}); }); });
    for(let i=0;i<todo.length;i+=10) await Promise.all(todo.slice(i,i+10).map(async m=>{ const s=await G(`https://global.flashscore.ninja/2/x/feed/df_st_1_${m.id}`); const k=s.match(/SG÷Corner kicks¬SH÷(\d+)¬SI÷(\d+)/); if(k){ m.hc=+k[1]; m.ac=+k[2]; out.push(m);} }));
    console.log('día',d,'terminados',todo.length);
  }
  fs.writeFileSync('out/fs.json',JSON.stringify(out)); console.log('con córners',out.length);
})();
