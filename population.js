(async () => {
  // 2020 Census county populations. Counties are matched to the map by FIPS code.
  const SEPTA = {
    '42101': ['Philadelphia', 1603797], '42091': ['Montgomery', 856553], '42017': ['Bucks', 646538],
    '42045': ['Delaware', 576830], '42029': ['Chester', 534413]
  };
  const MTA = {
    '36047': ['Kings (Brooklyn)', 2736074], '36081': ['Queens', 2405464], '36061': ['New York (Manhattan)', 1694251],
    '36103': ['Suffolk', 1525920], '36005': ['Bronx', 1472654], '36059': ['Nassau', 1395774],
    '36119': ['Westchester', 1004457], '36085': ['Richmond (Staten Island)', 495747], '36071': ['Orange', 401310],
    '36087': ['Rockland', 338329], '36027': ['Dutchess', 295911], '36079': ['Putnam', 97668]
  };
  const GEO = 'https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/counties-10m.json';
  const TOPO = 'https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js';

  const box = d3.select('#populationcmp');
  const status = box.append('p').text('Loading map…');
  const loadScript = src => new Promise((res, rej) => {
    if (window.topojson) return res();
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.body.appendChild(s);
  });
  let topo;
  try { [topo] = await Promise.all([d3.json(GEO), loadScript(TOPO)]); }
  catch (err) { status.style('color', '#b42318').text('Could not load the county boundary data.'); return; }
  status.remove();

  const all = topojson.feature(topo, topo.objects.counties).features;
  const panels = [
    { name: 'SEPTA', sub: '5 counties', data: SEPTA, color: U.c.s1 },
    { name: 'MTA', sub: '12 counties', data: MTA, color: U.c.s2 }
  ];
  panels.forEach(p => {
    p.fc = { type: 'FeatureCollection', features: all.filter(f => p.data[f.id]) };
    p.total = d3.sum(Object.values(p.data), d => d[1]);
  });

  const W = 900, PW = 430, PH = 400, margin = { t: 44, r: 0, b: 64, l: 0 };
  const { svg, g } = U.svg('#populationcmp', PH + margin.t + margin.b, margin);

  // One shared scale (same map scale on both panels, same color domain), so the two maps are directly comparable.
  const fits = panels.map(p => d3.geoMercator().fitSize([PW, PH], p.fc).scale());
  const k = d3.min(fits);
  const maxPop = d3.max(panels, p => d3.max(Object.values(p.data), d => d[1]));
  const fmt = d3.format(','), fmtM = v => d3.format('.1f')(v / 1e6) + 'M';

  panels.forEach((p, i) => {
    const proj = d3.geoMercator().scale(k).translate([0, 0]);
    const b = d3.geoPath(proj).bounds(p.fc);
    proj.translate([PW / 2 - (b[0][0] + b[1][0]) / 2, PH / 2 - (b[0][1] + b[1][1]) / 2]);
    const path = d3.geoPath(proj);
    const color = d3.scaleSequentialSqrt([0, maxPop], d3.interpolateRgb('#f4f5f7', p.color));
    const pg = g.append('g').attr('transform', `translate(${i * (W - PW)},0)`);

    pg.append('text').attr('x', 0).attr('y', -22).style('fill', U.c.ink).style('font-weight', 700).style('font-size', '16px').text(`${p.name} · ${p.sub}`);
    pg.append('text').attr('x', 0).attr('y', -6).style('font-size', '12px').text(`${fmtM(p.total)} people in these counties`);

    pg.selectAll('path').data(p.fc.features).join('path')
      .attr('d', path).attr('fill', d => color(p.data[d.id][1]))
      .attr('stroke', '#fff').attr('stroke-width', 1).style('cursor', 'pointer')
      .on('pointermove', function (e, d) {
        d3.select(this).raise().attr('stroke', U.c.ink).attr('stroke-width', 1.8);
        const [n, v] = p.data[d.id];
        U.tip.show(`<b>${n} County</b>${fmt(v)} people<br><span class="sub">${d3.format('.0%')(v / p.total)} of ${p.name}’s ${p.fc.features.length} counties</span>`, e);
      })
      .on('pointerleave', function () { d3.select(this).attr('stroke', '#fff').attr('stroke-width', 1); U.tip.hide(); });

    // legend: same population steps on both maps
    const steps = [1e5, 5e5, 1e6, 2e6, 2.7e6];
    const lg = pg.append('g').attr('transform', `translate(0,${PH + 18})`);
    steps.forEach((s, j) => {
      lg.append('rect').attr('x', j * 62).attr('y', 0).attr('width', 58).attr('height', 12).attr('rx', 2).attr('fill', color(s));
      lg.append('text').attr('x', j * 62 + 29).attr('y', 28).attr('text-anchor', 'middle').style('font-size', '11px').text(d3.format('~s')(s).replace('k', 'K').replace('M', 'M'));
    });
    lg.append('text').attr('x', 0).attr('y', 44).style('font-size', '11px').text('People per county (same scale on both maps)');
  });

  svg.append('title').text('County population maps of the SEPTA and MTA regions at the same map scale, 2020 Census');
})();