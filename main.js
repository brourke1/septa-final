const U = {
  c: { s1: '#f47230', s2: '#257de0', s3: '#00b894', ink: '#14171c', ink2: '#5b6370',
       grid: '#e3e6eb', axis: '#bcc2cc', gray: '#c5cbd4', gray2: '#9aa3b0' },
  svg(sel, h, m) {
    const w = 900;
    const svg = d3.select(sel).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img');
    const g = svg.append('g').attr('transform', `translate(${m.l},${m.t})`);
    return { svg, g, w: w - m.l - m.r, h: h - m.t - m.b };
  },
  axis(sel) {
    sel.select('.domain').attr('stroke', U.c.axis);
    sel.selectAll('.tick line').attr('stroke', U.c.grid);
    return sel;
  },
  num: s => +String(s).replace(/,/g, '')
};

(() => {
  const st = document.createElement('style');
  st.textContent = `
    .tt{position:fixed;z-index:50;pointer-events:none;background:#14171c;color:#fff;font:12px/1.45 Inter,system-ui,sans-serif;
        padding:8px 10px;border-radius:6px;max-width:260px;opacity:0;transition:opacity .12s;box-shadow:0 4px 14px rgba(0,0,0,.2)}
    .tt b{display:block;margin-bottom:2px;font-size:13px}.tt .sub{color:#c9ced6}
    .ctl{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 10px}
    .ctl .grp{display:inline-flex;border:1px solid #bcc2cc;border-radius:999px;overflow:hidden;background:#fff}
    .ctl button{border:0;background:transparent;padding:5px 14px;font:600 13px Inter,system-ui,sans-serif;color:#5b6370;cursor:pointer}
    .ctl button[aria-pressed=true]{background:#14171c;color:#fff}
    .ctl button:focus-visible{outline:2px solid #257de0;outline-offset:-2px}
    .chart svg{touch-action:pan-y}`;
  document.head.appendChild(st);

  let el;
  U.tip = {
    show(html, e) {
      if (!el) { el = document.createElement('div'); el.className = 'tt'; document.body.appendChild(el); }
      el.innerHTML = html; el.style.opacity = 1;
      const w = el.offsetWidth, h = el.offsetHeight;
      let x = e.clientX + 14, y = e.clientY + 14;
      if (x + w > innerWidth - 8) x = e.clientX - w - 14;
      if (y + h > innerHeight - 8) y = e.clientY - h - 14;
      el.style.left = Math.max(8, x) + 'px'; el.style.top = Math.max(8, y) + 'px';
    },
    hide() { if (el) el.style.opacity = 0; }
  };

  
  U.toggle = (sel, options, initial, onChange) => {
    const grp = d3.select(sel).append('div').attr('class', 'ctl').append('div').attr('class', 'grp').attr('role', 'group');
    const btns = grp.selectAll('button').data(options).join('button').attr('type', 'button').text(d => d.label)
      .attr('aria-pressed', d => d.key === initial)
      .on('click', (e, d) => { btns.attr('aria-pressed', b => b.key === d.key); onChange(d.key); });
  };


  U.chips = (sel, items, onChange) => {
    const grp = d3.select(sel).append('div').attr('class', 'ctl').append('div').attr('class', 'grp').attr('role', 'group');
    grp.selectAll('button').data(items).join('button').attr('type', 'button').attr('aria-pressed', true)
      .html(d => `<span style="color:${d.color}">●</span> ${d.label}`)
      .on('click', function (e, d) {
        const on = this.getAttribute('aria-pressed') !== 'true';
        this.setAttribute('aria-pressed', on); onChange(d.key, on);
      });
  };
})();

(() => {
  const CHARTS = [
    ['vehicleage.js', '#vehicleage'],
    ['capital.js',    '#budgetcmp'],
    ['capitalrate.js', '#capitalrate'],
    ['ridership1.js',  '#ridership1'],
    ['field.js', '#field'],
    ['population.js', '#populationcmp']
  ];

  const loadScript = src => new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.body.appendChild(s);
  });

  const start = () => CHARTS
    .filter(([, sel]) => document.querySelector(sel))
    .forEach(([src]) => loadScript(src).catch(console.error));

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();