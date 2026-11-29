const H={'x-fsign':'SW9D1eZo','user-agent':'Mozilla/5.0'};
const G=async u=>{ const r=await fetch(u,{headers:H}); return r.ok? await r.text():'ERR'+r.status; };
(async()=>{
 const t=await G('https://global.flashscore.ninja/2/x/feed/f_1_1_3_en_1');
 const b=t.split('~ZA÷').find(x=>x.startsWith('SPAIN: Segunda RFEF')) || t.split('~ZA÷').find(x=>x.startsWith('JAPAN'));
 console.log('BLOQUE', b.slice(0,600));
 const id=b.split('~AA÷')[1].slice(0,8); console.log('ID',id);
 const h=await G('https://global.flashscore.ninja/2/x/feed/df_hh_1_'+id); console.log('HH len',h.length); console.log('HH', h.slice(0,1500));
})();
