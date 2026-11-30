(async () => {
  const SEPTA_CSV = './data/Average_Daily_Ridership_By_Route.csv';
  const MTA_CSV = './data/MTA_Daily_Ridership_Data__2020_-_2025_20261129.csv';
  let septa, mta;
  try { [septa, mta] = await Promise.all([d3.csv(SEPTA_CSV), d3.csv(MTA_CSV)]); }
  catch (err) {
    d3.select('#ridership').append('p').style('color', '#b42318')
      .text('Could not load the ridership data files.');
    return;
  }

  const LAST = 202412; 
  const ym = (y, m) => y * 100 + m;
  const toDate = v => new Date(Math.floor(v / 100), (v % 100) - 1, 1);

  
  const trolleys = new Set(['T1', 'T2', 'T3', 'T4', 'T5', 'D1', 'D2', 'G1']);
  const modeOf = r => trolleys.has(r) ? 'Trolley' : ['B', 'L1', 'M1', 'RRD'].includes(r) ? 'Rail' : 'Bus';
  const rows = septa.map(r => ({
    route: r.Route, y: +r.Calendar_Year, m: +r.Calendar_Month, n: U.num(r.Average_Daily_Ridership), mode: modeOf(r.Route)
  }));
  const base = new Map(rows.filter(r => r.y === 2019).map(r => [`${r.route}|${r.m}`, r.n]));
  const matched = rows
    .filter(r => r.y >= 2020 && ym(r.y, r.m) <= LAST && r.mode !== 'Rail' && base.has(`${r.route}|${r.m}`))
    .map(r => ({ ...r, b: base.get(`${r.route}|${r.m}`) }));
  const septaSeries = mode => Array.from(
    d3.rollup(matched.filter(r => r.mode === mode), v => d3.sum(v, d => d.n) / d3.sum(v, d => d.b), r => ym(r.y, r.m)),
    ([k, v]) => ({ k, t: toDate(k), v })
  ).sort((a, b) => a.k - b.k);

  const parse = d3.timeParse('%m/%d/%Y');
  const mtaRows = mta.map(r => ({ t: parse(r.Date), r })).filter(o => o.t);
  const mtaSeries = col => Array.from(
    d3.rollup(
      mtaRows.map(o => ({ k: ym(o.t.getFullYear(), o.t.getMonth() + 1), v: parseFloat(String(o.r[col]).replace('%', '')) / 100 }))
        .filter(o => o.k <= LAST && isFinite(o.v)),
      v => d3.mean(v, d => d.v), o => o.k),
    ([k, v]) => ({ k, t: toDate(k), v })
  ).sort((a, b) => a.k - b.k);

  const series = [
    { key: 'sbus', name: 'SEPTA bus',     color: U.c.s1, pts: septaSeries('Bus') },
    { key: 'strl', name: 'SEPTA trolley', color: U.c.s1, dash: '5 4', pts: septaSeries('Trolley') },
    { key: 'mbus', name: 'MTA bus',       color: U.c.s2, pts: mtaSeries('Buses: % of Comparable Pre-Pandemic Day') },
    { key: 'msub', name: 'MTA subway',    color: U.c.s2, dash: '5 4', pts: mtaSeries('Subways: % of Comparable Pre-Pandemic Day') }
  ];
  const active = new Set(series.map(s => s.key));
  const fmtPct = d3.format('.0%'), fmtMon = d3.timeFormat('%b %Y');

  U.chips('#ridership', series.map(s => ({ key: s.key, label: s.name, color: s.color })),
    (k, on) => { on ? active.add(k) : active.delete(k); update(); });

  const { svg, g, w, h } = U.svg('#ridership', 380, { t: 16, r: 130, b: 34, l: 60 });
  const x = d3.scaleTime().domain([new Date(2020, 2, 1), new Date(2025, 0, 1)]).range([0, w]);
  const y = d3.scaleLinear().domain([0, 1.1]).range([h, 0]);
  U.axis(g.append('g').attr('transform', `translate(0,${h})`).call(d3.axisBottom(x).ticks(5).tickFormat(d3.timeFormat('%Y'))));
  U.axis(g.append('g').call(d3.axisLeft(y).ticks(5).tickFormat(fmtPct).tickSize(-w)));
  g.append('line').attr('x1', 0).attr('x2', w).attr('y1', y(1)).attr('y2', y(1))
    .attr('stroke', U.c.ink2).attr('stroke-dasharray', '4 4');
  g.append('text').attr('x', 4).attr('y', y(1) - 6).style('font-size', '11px').style('fill', U.c.ink2).text('Pre-pandemic level');

  const line = d3.line().x(d => x(d.t)).y(d => y(d.v));
  const layers = series.map(s => {
    const lg = g.append('g');
    return {
      s, g: lg,
      path: lg.append('path').attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', 2.5)
        .attr('stroke-dasharray', s.dash || null).attr('d', line(s.pts)),
      label: lg.append('text').style('fill', U.c.ink).style('font-weight', 600).style('font-size', '12px')
    };
  });

  function update() {
    const shown = series.filter(s => active.has(s.key));
    const ends = shown.map(s => ({ s, y: y(s.pts[s.pts.length - 1].v) })).sort((a, b) => a.y - b.y);
    ends.forEach((e, i) => { e.ly = i && e.y < ends[i - 1].ly + 16 ? ends[i - 1].ly + 16 : e.y; });
    layers.forEach(l => {
      l.g.style('display', active.has(l.s.key) ? null : 'none');
      const last = l.s.pts[l.s.pts.length - 1], e = ends.find(o => o.s === l.s);
      l.label.text(`${l.s.name} ${fmtPct(last.v)}`).attr('x', w + 8).attr('y', (e ? e.ly : y(last.v)) + 4);
    });
  }
  update();

  const months = Array.from(new Set(series.flatMap(s => s.pts.map(p => p.k)))).sort((a, b) => a - b);
  const guide = g.append('line').attr('y1', 0).attr('y2', h).attr('stroke', U.c.ink2)
    .style('display', 'none').attr('pointer-events', 'none');
  g.append('rect').attr('width', w).attr('height', h).attr('fill', 'none').attr('pointer-events', 'all')
    .on('pointermove', e => {
      const mx = d3.pointer(e)[0];
      const k = d3.least(months, m => Math.abs(x(toDate(m)) - mx));
      const lines = series.filter(s => active.has(s.key)).map(s => {
        const p = s.pts.find(d => d.k === k);
        return p ? `<span style="color:${s.color}">●</span> ${s.name}: <b style="display:inline">${fmtPct(p.v)}</b>` : null;
      }).filter(Boolean);
      if (!lines.length) { guide.style('display', 'none'); return U.tip.hide(); }
      guide.style('display', null).attr('x1', x(toDate(k))).attr('x2', x(toDate(k)));
      U.tip.show(`<b>${fmtMon(toDate(k))}</b>${lines.join('<br>')}<br><span class="sub">SEPTA: vs same month of 2019 · MTA: vs comparable pre-pandemic day</span>`, e);
    })
    .on('pointerleave', () => { guide.style('display', 'none'); U.tip.hide(); });
  svg.append('title').text('Ridership recovery against pre-pandemic levels, SEPTA bus and trolley versus MTA bus and subway, 2020 to 2024');
})();