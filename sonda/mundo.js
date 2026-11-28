// córners por partido en TODAS las ligas de ESPN (últimos 12 meses)
const fs = require('fs');
const J = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) {} await new Promise(r => setTimeout(r, 600)); } return null; };
(async () => {
  const L = []; let page = 1;
  for (;;) { const j = await J(`https://sports.core.api.espn.com/v2/sports/soccer/leagues?limit=200&page=${page}`); if (!j) break; L.push(...(j.items || []).map(x => x.$ref)); if (page >= (j.pageCount || 1)) break; page++; }
  console.log('ligas', L.length);
  const slugs = [];
  for (let i = 0; i < L.length; i += 20) { const r = await Promise.all(L.slice(i, i + 20).map(u => J(u.replace('http:', 'https:')))); r.forEach(x => x && x.slug && slugs.push({s: x.slug, n: x.name || x.abbreviation})); }
  console.log('slugs', slugs.length);
  const months = ['202512','202601','202602','202603','202604','202605','202606','202607','202608','202609','202610','202611'];
  const out = [];
  for (let i = 0; i < slugs.length; i += 8) await Promise.all(slugs.slice(i, i + 8).map(async ({s, n}) => {
    const v = [], seen = new Set();
    const res = await Promise.all(months.map(m => J(`https://site.api.espn.com/apis/site/v2/sports/soccer/${s}/scoreboard?dates=${m}&limit=500`)));
    let tot = 0;
    res.forEach(j => (j && j.events || []).forEach(e => { if (seen.has(e.id)) return; seen.add(e.id); const c = e.competitions[0]; if (!c || c.status.type.state !== 'post') return; tot++;
      const cs = c.competitors.map(t => { const st = {}; (t.statistics || []).forEach(x => st[x.name] = x.displayValue); return st.wonCorners != null ? +st.wonCorners : null; });
      if (cs.length === 2 && cs[0] != null && cs[1] != null && cs[0] + cs[1] > 0) v.push([e.date.slice(0, 7), cs[0] + cs[1]]); }));
    if (tot) out.push({s, n, jugados: tot, conCorners: v.length, v});
  }));
  fs.writeFileSync('out/mundo.json', JSON.stringify(out)); console.log('con datos', out.filter(x => x.conCorners >= 30).length);
})();
