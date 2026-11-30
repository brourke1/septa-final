// Approximate vehicle age in 2026 (2026 minus build year; MTA figures are the agency's own).
// Sources: MTA Annual Performance Metrics report (fleet avg 23.6 yrs, R46 ~45, R179 2.3);
// SEPTA B-IV built 1982-84, M-4 built 1996-99 (SEPTA / DVRPC / Inquirer).
(() => {
  const data = [
    { label: 'SEPTA Broad Street Line (B-IV, 1982–84)', age: 43,   s: 's1' },
    { label: 'SEPTA Market-Frankford (M-4, 1997–99)',   age: 28,   s: 's1' },
    { label: 'NYC subway, oldest class (R46)',          age: 45,   s: 's2' },
    { label: 'NYC subway, fleet average',               age: 23.6, s: 's2' },
    { label: 'NYC subway, newest class (R179)',         age: 2.3,  s: 's2' }
  ];
  const { svg, g, w, h } = U.svg('#vehicleage', 290, { t: 8, r: 50, b: 30, l: 270 });
  const x = d3.scaleLinear().domain([0, 50]).range([0, w]);
  const y = d3.scaleBand().domain(data.map(d => d.label)).range([0, h]).padding(0.3);

  U.axis(g.append('g').attr('transform', `translate(0,${h})`).call(d3.axisBottom(x).ticks(5).tickSize(-h)));
  g.append('g').call(d3.axisLeft(y).tickSize(0)).select('.domain').remove();
  g.selectAll('.tick text').style('fill', U.c.ink).attr('x', -10);
  g.selectAll('rect').data(data).join('rect')
    .attr('y', d => y(d.label)).attr('height', y.bandwidth()).attr('width', d => x(d.age)).attr('rx', 3)
    .attr('fill', d => U.c[d.s]);
  g.selectAll('.v').data(data).join('text')
    .attr('x', d => x(d.age) + 6).attr('y', d => y(d.label) + y.bandwidth() / 2 + 4)
    .style('fill', U.c.ink).style('font-weight', 600).text(d => `${d.age} yrs`);
  svg.append('title').text('Approximate age of SEPTA and NYC subway rail vehicles');
})();
