(async () => {
  const SEPTA_CSV = './data/Detail_of_Expenses_by_Company.csv';
  const MTA_CSV = './data/MTAexpenses.csv'; 

  const box = d3.select('#budgetcmp');
  const status = box.append('p').text('Loading budget data…');
  let septa, mta;
  try {
    [septa, mta] = await Promise.all([
      d3.csv(SEPTA_CSV),
      d3.csv(MTA_CSV, r => {
        if (r.Scenario !== 'Adopted Budget' || r['Fiscal Year'] !== r['Financial Plan Year']) return;
        const debt = r.Type === 'Debt Service Expenses';
        if (!debt && r.Type !== 'Total Expenses Before Non-Cash Liability Adjs.') return;
        return { y: +r['Fiscal Year'], agency: r.Agency, debt, a: +String(r.Amount).replace(/,/g, '') };
      })
    ]);
  } catch (err) {
    status.style('color', '#b42318').text('Could not load the budget data files.');
    return;
  }
  status.remove();

  const COMP = { city: 'City_Transit__in__000s_', victory: 'Victory__in__000s_', frontier: 'Frontier__in__000s_', rail: 'Regional_Rail__in__000s_' };
  const sum = (rows, col) => d3.sum(rows, r => +r[col]) / 1000;
  const septaBy = {};
  d3.group(septa.filter(r => r.Type === 'Budgeted'), r => +r.Fiscal_Year).forEach((rows, y) => {
    const c = Object.fromEntries(Object.entries(COMP).map(([k, col]) => [k, sum(rows, col)]));
    const noncash = rows.filter(r => /Depreciation|Debt Service/i.test(r.Division));
    const total = d3.sum(Object.values(c));
    const dep = d3.sum(Object.values(COMP), col => sum(noncash, col));
    septaBy[y] = { total, ex: total - dep, city: c.city, rail: c.rail, sub: c.victory + c.frontier, hq: 0 };
  });

  const GROUP = { NYCT: 'city', MTABC: 'city', LIRR: 'rail', MNR: 'rail', SIR: 'sub', BT: 'sub' };
  const mtaBy = {};
  d3.group(mta, r => r.y).forEach((rows, y) => {
    const by = k => d3.sum(rows.filter(r => (GROUP[r.agency] || 'hq') === k), r => r.a) / 1e6;
    mtaBy[y] = {
      total: d3.sum(rows, r => r.a) / 1e6,
      ex: d3.sum(rows.filter(r => !r.debt), r => r.a) / 1e6,
      city: by('city'), rail: by('rail'), sub: by('sub'), hq: by('hq')
    };
  });

  const YEAR = 2024;
  const years = [YEAR].filter(y => septaBy[y] && mtaBy[y]);
  if (!years.length) { box.append('p').style('color', '#b42318').text(`FY${YEAR} is missing from one of the budget files.`); return; }
  const DATA = Object.fromEntries(years.map(y => [y,
    Object.fromEntries(Object.keys(septaBy[y]).map(k => [k, [septaBy[y][k], mtaBy[y][k]]]))]));

  const ROWS = [
    { k: 'total', label: 'Total budget', sub: 'Includes debt service', total: true,
      d: 'SEPTA: all divisions, including debt service interest and depreciation. MTA: operating expenses plus debt service.' },
    { k: 'ex', label: 'Excluding debt service', sub: 'and depreciation', total: true,
      d: 'SEPTA total less debt service interest and depreciation. MTA operating expenses before debt service.' },
    { k: 'city', label: 'City transit', sub: 'SEPTA City Transit · MTA NYCT + MTA Bus',
      d: 'SEPTA City Transit (Philadelphia buses, subway, trolleys) vs. New York City Transit plus MTA Bus Company.' },
    { k: 'rail', label: 'Commuter rail', sub: 'SEPTA Regional Rail · LIRR + Metro-North',
      d: 'SEPTA Regional Rail vs. Long Island Rail Road plus Metro-North.' },
    { k: 'sub', label: 'Suburban and other', sub: 'SEPTA Victory + Frontier · MTA SIR + B&T',
      d: 'SEPTA’s suburban bus and trolley companies vs. Staten Island Railway plus Bridges and Tunnels.' },
    { k: 'hq', label: 'Headquarters and other', sub: 'MTA only',
      d: 'MTA headquarters, construction and development, bus company corporate, captive insurer and other accounts. SEPTA allocates headquarters costs to its operating companies.' }
  ];
  const state = { year: YEAR, metric: 'usd' };
  const fmtUsd = v => v >= 1000 ? `$${d3.format('.1f')(v / 1000)}B` : `$${d3.format(',.0f')(v)}M`;
  const fmtPct = d3.format('.0%');

  U.toggle('#budgetcmp', [{ key: 'usd', label: 'Dollars' }, { key: 'share', label: 'Share of total' }], state.metric,
    k => { state.metric = k; draw(); });

  const rowH = 62, margin = { t: 30, r: 90, b: 12, l: 250 };
  const { svg, g, w } = U.svg('#budgetcmp', ROWS.length * rowH + margin.t + margin.b, margin);
  const x = d3.scaleLinear().range([0, w]);

  function draw() {
    g.selectAll('*').remove();
    const D = DATA[state.year], share = state.metric === 'share';
    const rows = share ? ROWS.filter(r => !r.total) : ROWS;
    const val = (r, i) => share ? D[r.k][i] / D.total[i] : D[r.k][i];
    x.domain([0, share ? 0.7 : d3.max(rows, r => d3.max(D[r.k]))]);

    [['SEPTA', U.c.s1], ['MTA', U.c.s2]].forEach(([n, c], i) => {
      g.append('circle').attr('cx', i * 80 + 5).attr('cy', -18).attr('r', 5).attr('fill', c);
      g.append('text').attr('x', i * 80 + 15).attr('y', -14).style('fill', U.c.ink).style('font-size', '12px').text(n);
    });
    g.append('text').attr('x', w).attr('y', -14).attr('text-anchor', 'end').style('font-size', '11px')
      .text(`FY${state.year} adopted operating budget${share ? ', share of each agency’s total' : ''}`);

    rows.forEach((r, j) => {
      const rg = g.append('g').attr('transform', `translate(0,${j * rowH})`).style('cursor', 'pointer');
      rg.append('rect').attr('x', -margin.l).attr('width', w + margin.l + margin.r).attr('height', rowH).attr('fill', 'transparent');
      if (r.total && j === 1) rg.append('line').attr('x1', -margin.l).attr('x2', w).attr('y1', 0).attr('y2', 0).attr('stroke', U.c.grid);
      rg.append('text').attr('x', -10).attr('y', 24).attr('text-anchor', 'end').style('fill', U.c.ink).style('font-weight', 600).text(r.label);
      rg.append('text').attr('x', -10).attr('y', 40).attr('text-anchor', 'end').style('font-size', '11px').text(r.sub);
      [[U.c.s1, 0], [U.c.s2, 1]].forEach(([c, i]) => {
        const v = val(r, i), y0 = 10 + i * 20;
        rg.append('rect').attr('x', 0).attr('y', y0).attr('height', 16).attr('rx', 3).attr('fill', c).attr('width', Math.max(0, x(v)));
        rg.append('text').attr('x', x(v) + 6).attr('y', y0 + 12).style('fill', U.c.ink).style('font-size', '12px').style('font-weight', 600)
          .text(r.k === 'hq' && i === 0 ? 'allocated' : share ? fmtPct(v) : fmtUsd(v));
      });
      rg.on('pointermove', e => {
        g.selectAll('g').style('opacity', function () { return this === rg.node() ? 1 : 0.45; });
        const [s, m] = D[r.k];
        U.tip.show(`<b>${r.label} · FY${state.year}</b>
          <span style="color:${U.c.s1}">●</span> SEPTA: <b style="display:inline">${r.k === 'hq' ? 'allocated to companies' : fmtUsd(s)}</b>${share || r.total ? '' : ` (${fmtPct(s / D.total[0])} of total)`}<br>
          <span style="color:${U.c.s2}">●</span> MTA: <b style="display:inline">${fmtUsd(m)}</b>${share || r.total ? '' : ` (${fmtPct(m / D.total[1])} of total)`}<br>
          <span class="sub">${r.d}</span>`, e);
      }).on('pointerleave', () => { g.selectAll('g').style('opacity', 1); U.tip.hide(); });
    });
  }
  draw();
  svg.append('title').text('SEPTA and MTA adopted operating budgets, total and by operating company');
})();