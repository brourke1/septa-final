(function () {
  var root = document.getElementById('field');
  if (!root || !window.d3) return;
  var st = document.createElement('style'); st.textContent = "\n#field { --f-ink:#14171c; --f-ink2:#5b6370; --f-grid:#e3e6eb; --f-axis:#bcc2cc; --f-hair:rgba(20,23,28,.12); --f-page:#f6f7f9;\n  --f-septa:#f47230; --f-dot:#8a93a1; color:var(--f-ink2); font:16px/1.6 Inter,system-ui,-apple-system,\"Segoe UI\",Roboto,sans-serif; }\n#field *, #field *::before, #field *::after { box-sizing:border-box; }\n#field h3 { font:700 clamp(1.6rem,5vw,2.2rem)/1.1 \"Barlow Condensed\",\"Arial Narrow\",\"Helvetica Neue\",sans-serif; color:var(--f-ink); margin:0 0 10px; }\n#field p { max-width:66ch; margin:0 0 14px; }\n#field .f-lede { font-size:1.1rem; color:var(--f-ink); }\n#field .f-fine { font-size:.85rem; }\n#field section { padding-block:24px; border-top:1px solid var(--f-hair); }\n#field .f-controls { margin:14px 0 6px; }\n#field .f-seg { display:inline-flex; flex-wrap:wrap; gap:6px; }\n#field .f-seg button { font:500 .9rem Inter,system-ui,sans-serif; color:var(--f-ink); background:transparent; border:1.5px solid var(--f-axis); border-radius:999px; padding:5px 14px; cursor:pointer; }\n#field .f-seg button:hover { border-color:var(--f-ink2); }\n#field .f-seg button[aria-pressed=\"true\"] { background:var(--f-ink); color:var(--f-page); border-color:var(--f-ink); }\n#field button:focus-visible, #field .row:focus-visible { outline:2px solid var(--f-ink); outline-offset:2px; }\n#field .f-legend { display:flex; flex-wrap:wrap; gap:4px 18px; margin:10px 0 4px; font-size:.88rem; }\n#field .f-key { display:inline-flex; align-items:center; gap:7px; }\n#field .f-sw { width:12px; height:12px; border-radius:50%; display:inline-block; }\n#field .f-sw.septa { background:var(--f-septa); } #field .f-sw.grey { background:var(--f-dot); }\n#field #fld-chart svg { display:block; max-width:100%; overflow:visible; }\n#field .grid { stroke:var(--f-grid); stroke-width:1; } #field .axis { stroke:var(--f-axis); stroke-width:1; }\n#field .t { fill:var(--f-ink2); font:12px Inter,system-ui,sans-serif; }\n#field .tb { fill:var(--f-ink); font:600 14px Inter,system-ui,sans-serif; }\n#field .val { fill:var(--f-ink); font:600 12.5px Inter,system-ui,sans-serif; }\n#field .other { fill:var(--f-dot); opacity:.9; }\n#field .hi, #field .other { stroke:var(--f-page); stroke-width:1.5; }\n#field .hi.s1 { fill:var(--f-septa); } #field .hi.s2 { fill:var(--f-dot); }\n#field .med { stroke:var(--f-ink); stroke-width:2; stroke-linecap:round; }\n#field .near { fill:none; stroke:var(--f-ink); stroke-width:2; pointer-events:none; }\n#field ul { padding-left:1.1em; max-width:66ch; } #field li { margin-bottom:6px; }\n#fld-tip { position:fixed; z-index:50; pointer-events:none; max-width:260px; background:#14171c; color:#f6f7f9; border-radius:8px; padding:8px 10px; font:13px/1.4 Inter,system-ui,sans-serif; box-shadow:0 4px 16px rgba(0,0,0,.25); }\n#fld-tip[hidden] { display:none; } #fld-tip b { font-weight:700; } #fld-tip .m { opacity:.8; }\n@media (prefers-reduced-motion: reduce) { #field * { transition:none !important; animation:none !important; } }\n"; document.head.appendChild(st);
  var tipEl = document.createElement('div'); tipEl.id = 'fld-tip'; tipEl.setAttribute('role', 'status'); tipEl.hidden = true; document.body.appendChild(tipEl);
  var d3 = window.d3;
  var HERE = document.currentScript && document.currentScript.src;
  var CSV = (root.getAttribute('data-csv')) || (HERE ? new URL('data/ntd_annual_metrics_export.csv', HERE).href : 'data/ntd_annual_metrics_export.csv');
  var SEPTA = 30019, PEERS = { 30019: 's1', 20008: 's2' };
  var MODES = [
    { k: 'HR', name: 'Heavy rail' },
    { k: 'CR', name: 'Commuter rail' },
    { k: 'MB', name: 'Bus' },
    { k: 'TB', name: 'Trolleybus' }
  ];
  var MEAS = [
    { k: 'trips_per_revenue_hour', name: 'Riders per revenue hour', hi: true, fmt: function (v) { return v.toFixed(1); }, ax: function (v) { return String(Math.round(v)); } },
    { k: 'cost_per_trip_usd', name: 'Operating cost per trip', hi: false, fmt: function (v) { return '$' + v.toFixed(2); }, ax: function (v) { return '$' + Math.round(v); } },
    { k: 'cost_per_revenue_hour_usd', name: 'Operating cost per revenue hour', hi: false, fmt: function (v) { return '$' + Math.round(v).toLocaleString('en-US'); }, ax: function (v) { return '$' + Math.round(v); } },
    { k: 'cost_per_passenger_mile_usd', name: 'Operating cost per passenger mile', hi: false, fmt: function (v) { return '$' + v.toFixed(2); }, ax: function (v) { return '$' + v.toFixed(v < 5 ? 1 : 0); } },
    { k: 'fare_share_of_cost_pct', name: 'Fares as a share of operating cost', hi: true, fmt: function (v) { return v.toFixed(1) + '%'; }, ax: function (v) { return Math.round(v) + '%'; } }
  ];
  var tip = document.getElementById('fld-tip');
  var state = { mode: 'HR', bus: 'large', pin: null }, rows = [];

  function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function shortName(a) {
    var m = /dba:\s*(.+)$/i.exec(a), s = m ? m[1] : a.split(',')[0];
    return s.length > 30 ? s.slice(0, 29) + '…' : s;
  }
  function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function showTip(title, lines, x, y) {
    tip.textContent = '';
    tip.appendChild(mk('b', null, title));
    lines.forEach(function (l) { tip.appendChild(mk('div', l[1] ? 'm' : null, l[0])); });
    tip.hidden = false;
    var w = tip.offsetWidth, h = tip.offsetHeight, left = x + 14, top = y + 14;
    if (left + w > innerWidth - 10) left = Math.max(10, x - w - 14);
    if (top + h > innerHeight - 10) top = Math.max(10, y - h - 14);
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  }
  function hideTip() { tip.hidden = true; }
  addEventListener('scroll', hideTip, { passive: true });

  function peers(mode, bus) {
    return rows.filter(function (r) { return r.mode === mode && (mode !== 'MB' || bus === 'all' || r.vehicles_in_mode >= 250); });
  }
  function rankOf(set, m) {
    var me = set.filter(function (r) { return r.ntd_id === SEPTA; })[0];
    if (!me || me[m.k] == null) return null;
    var vals = set.map(function (r) { return r[m.k]; }).filter(function (v) { return v != null; }).sort(d3.ascending);
    var v = me[m.k];
    var rank = vals.filter(function (p) { return m.hi ? p > v : p < v; }).length + 1;
    return { v: v, rank: rank, n: vals.length, med: d3.median(vals) };
  }
  function rankText(rk, m) { return ord(rk.rank) + ' ' + (m.hi ? 'highest' : 'lowest') + ' of ' + rk.n; }

//switch between graphs and stuff
  function seg(id, items, key) {
    var host = document.getElementById(id); host.textContent = '';
    items.forEach(function (it) {
      var b = mk('button', null, it.name); b.type = 'button';
      b.setAttribute('aria-pressed', String(state[key] === it.k));
      b.addEventListener('click', function () { state[key] = it.k; controls(); draw({ animate: key === 'mode' }); });
      host.appendChild(b);
    });
  }
  function controls() {
    seg('fld-modes', MODES, 'mode');
    var md = MODES.filter(function (m) { return m.k === state.mode; })[0], note = md.note;
    if (md.k === 'MB') {
      note = 'Bus is compared among the ' + peers('MB', 'large').length + ' agencies that run 250 or more buses in service. The thousand-odd smaller, mostly rural bus agencies are left out, since their service is not comparable.';
    }
    document.getElementById('fld-mnote').textContent = note;
  }

//actual charts (will try to fix this up later)
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return (h % 1000) / 1000; }

  var prevPos = {}, reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = d3.easeCubicInOut, DOT = 4.5, BIG = 7.5;

  function draw(opts) {
    var anim = !!(opts && opts.animate) && !reduced;
    var host = document.getElementById('fld-chart');
    var W = Math.floor(host.clientWidth);
    if (W < 200) return;
    var set = peers(state.mode, state.bus), rh = 132, m = { l: 4, r: 18, t: 4, b: 6 };
    var H = m.t + MEAS.length * rh + m.b, info = [];
    var cap = document.getElementById('fld-pincap'), pr0 = state.pin && set.filter(function (r) { return r.ntd_id === state.pin; })[0];
    cap.hidden = true; if (false) cap.textContent = 'Marked with a ring: ' + pr0.agency + ' (' + pr0.city + ', ' + pr0.state + ')';
    var old = prevPos, newPrev = {}, oldSvg = anim ? host.querySelector('svg') : null;
    if (oldSvg) host.removeChild(oldSvg);
    host.textContent = '';
    var svg = d3.select(host).append('svg').attr('width', W).attr('height', H).attr('viewBox', '0 0 ' + W + ' ' + H)
      .attr('role', 'group').attr('aria-label', 'Strip charts of SEPTA against every other agency for the chosen mode');
    if (oldSvg) {
      host.style.position = 'relative';
      oldSvg.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none';
      host.appendChild(oldSvg);
      d3.select(oldSvg).transition().duration(300).style('opacity', 0).remove();
    }
    function place(sel, i, r, fy, rad, fade) {
      if (!anim) return sel.attr('cx', r._x).attr('cy', fy).attr('r', rad);
      var o = old[i] && old[i][r.ntd_id];
      sel.attr('cx', o ? o.x : r._x).attr('cy', o ? o.y : fy).attr('r', o ? rad : 0);
      sel.transition().duration(700).ease(EASE).attr('cx', r._x).attr('cy', fy).attr('r', rad);
      return sel;
    }
    function link(id) {
      info.forEach(function (ri) {
        var p = id != null && ri.pos[id];
        if (p) ri.ring.attr('cx', p.x).attr('cy', p.y).attr('visibility', 'visible'); else ri.ring.attr('visibility', 'hidden');
      });
    }
    state.link = link;
    MEAS.forEach(function (ms, i) {
      var y0 = m.t + i * rh, cy = y0 + 80;
      var pts = set.filter(function (r) { return r[ms.k] != null; });
      var g = svg.append('g').attr('class', 'row').attr('tabindex', 0).attr('role', 'group');
      var rk = rankOf(set, ms);
      g.append('text').attr('class', 'tb').attr('x', m.l).attr('y', y0 + 16).text(ms.name);
      g.append('text').attr('class', 't').attr('x', m.l).attr('y', y0 + 34)
        .text(rk ? 'SEPTA: ' + rankText(rk, ms) + ' · median ' + ms.fmt(rk.med) : 'SEPTA does not report this for the mode');
      if (!pts.length) return;
      var vals = pts.map(function (r) { return r[ms.k]; }).sort(d3.ascending);
      var hiLim = d3.quantile(vals, 0.97);
      pts.forEach(function (r) { if (PEERS[r.ntd_id]) hiLim = Math.max(hiLim, r[ms.k] * 1.12); });
      var sc = d3.scaleLinear().domain([0, hiLim]).nice(5).range([m.l, W - m.r]);
      var ticks = sc.ticks(5), off = 0;
      ticks.forEach(function (tv, j) {
        g.append('line').attr('class', j === 0 ? 'axis' : 'grid').attr('x1', sc(tv)).attr('x2', sc(tv)).attr('y1', y0 + 52).attr('y2', y0 + 108);
        g.append('text').attr('class', 't').attr('x', sc(tv)).attr('y', y0 + 124)
          .attr('text-anchor', j === 0 ? 'start' : (j === ticks.length - 1 ? 'end' : 'middle')).text(ms.ax(tv));
      });
      var xs = [], ys = [], dom = sc.domain()[1];
      pts.forEach(function (r) {
        var v = r[ms.k]; if (v > dom) off++;
        r._x = sc(Math.min(v, dom)); r._y = cy + (hash(String(r.ntd_id) + ms.k) - 0.5) * 36;
      });
      pts.filter(function (r) { return !PEERS[r.ntd_id]; }).forEach(function (r) {
        place(g.append('circle').attr('class', 'other'), i, r, r._y, DOT);
      });
      var med = d3.median(vals);
      g.append('line').attr('class', 'med').attr('x1', sc(med)).attr('x2', sc(med)).attr('y1', cy - 26).attr('y2', cy + 26);
      var hl = pts.filter(function (r) { return PEERS[r.ntd_id]; }).sort(function (a, b) { return (a.ntd_id === SEPTA) - (b.ntd_id === SEPTA); });
      hl.forEach(function (r) { place(g.append('circle').attr('class', 'hi ' + PEERS[r.ntd_id]), i, r, cy, BIG); });
      var tiers = [{ dy: -16, last: -1e9 }, { dy: 28, last: -1e9 }, { dy: -34, last: -1e9 }];
      hl.slice().sort(function (a, b) { return a._x - b._x; }).forEach(function (r) {
        if (W < 560 && r.ntd_id !== SEPTA) return;
        var nm = r.ntd_id === SEPTA ? 'SEPTA' : 'MTA';
        var tier = tiers.filter(function (t) { return r._x - t.last >= 96; })[0] || tiers.slice().sort(function (a, b) { return a.last - b.last; })[0];
        tier.last = r._x;
        g.append('text').attr('class', 'val').attr('x', r._x).attr('y', cy + tier.dy)
          .attr('text-anchor', r._x < 60 ? 'start' : (r._x > W - 60 ? 'end' : 'middle')).text(nm + ' ' + ms.fmt(r[ms.k]));
      });
      if (off) g.append('text').attr('class', 't').attr('x', W - m.r).attr('y', y0 + 16).attr('text-anchor', 'end').text(off + ' beyond the axis');
      if (anim) g.selectAll('text, .grid, .axis, .med').attr('opacity', 0).transition().delay(250).duration(450).attr('opacity', 1);
      g.attr('aria-label', ms.name + '. ' + (rk ? 'SEPTA ' + ms.fmt(rk.v) + ', ' + rankText(rk, ms) + '.' : 'SEPTA not reported.'));

      var del = d3.Delaunay.from(pts, function (r) { return r._x; }, function (r) { return r._y; });
      var ring = g.append('circle').attr('class', 'near').attr('r', DOT + 4).attr('visibility', 'hidden');
      var pos = {}; pts.forEach(function (r) { pos[r.ntd_id] = { x: r._x, y: PEERS[r.ntd_id] ? cy : r._y }; });
      info.push({ ring: ring, pos: pos }); newPrev[i] = pos;
      var pp = state.pin && pos[state.pin];
      if (pp) {
        var pr = pts.filter(function (r) { return r.ntd_id === state.pin; })[0];
        g.append('circle').attr('class', 'near').attr('cx', pp.x).attr('cy', pp.y).attr('r', DOT + 5).attr('stroke-width', 2.5);
        g.append('text').attr('class', 'pinlab').attr('x', pp.x).attr('y', pp.y + 26)
          .attr('text-anchor', pp.x < 90 ? 'start' : (pp.x > W - 90 ? 'end' : 'middle'))
          .text(ms.fmt(pr[ms.k]));
      }
      var hit = g.append('rect').attr('x', 0).attr('y', y0 + 48).attr('width', W).attr('height', 66).attr('fill', 'transparent');
      function lines(r) {
        var l = [[r.city + ', ' + r.state, true], [ms.name + ': ' + ms.fmt(r[ms.k]), false]];
        l.push([r.vehicles_in_mode.toLocaleString('en-US') + ' vehicles in service in this mode', true]);
        return l;
      }
      hit.on('pointermove', function (e) {
        var p = d3.pointer(e, svg.node()), j = del.find(p[0], p[1]), r = pts[j];
        link(r.ntd_id);
        showTip(r.agency, lines(r), e.clientX, e.clientY);
      }).on('pointerleave', function () { link(null); hideTip(); });
      g.on('focus', function () {
        var me = pts.filter(function (r) { return r.ntd_id === SEPTA; })[0]; if (!me) return;
        var b = this.getBoundingClientRect(); showTip(me.agency, lines(me), b.left + 40, b.top + 40);
      }).on('blur', hideTip);
    });
    prevPos = newPrev;
  }

  function num(x) { x = (x || '').replace(/[$,]/g, '').trim(); return x === '' || isNaN(+x) ? null : +x; }
  var FLAGS = ['Unlinked Passenger Trips Questionable', 'Vehicle Revenue Hours Questionable', 'Total Operating Expenses Questionable', 'Fare Revenues Earned Questionable'];
  var KEEP = { HR: 1, CR: 1, MB: 1, TB: 1 };
  function fromExport(raw) {
    var agg = new Map(), dropQ = 0, dropZ = 0;
    raw.forEach(function (x) {
      if (x['Report Year'] !== '2025') return;
      if (FLAGS.some(function (k) { return x[k]; })) { dropQ++; return; }
      var upt = num(x['Unlinked Passenger Trips']), vrh = num(x['Vehicle Revenue Hours']), op = num(x['Total Operating Expenses']), fare = num(x['Fare Revenues Earned']), pm = num(x['Passenger Miles']);
      if (!(upt && vrh && op)) { dropZ++; return; }
      var key = x['NTD ID'] + '|' + x.Mode, a = agg.get(key);
      if (!a) agg.set(key, a = { agency: x.Agency, city: x.City, state: x.State, ntd_id: +x['NTD ID'], mode: x.Mode, mode_name: x['Mode Name'], veh: 0, upt: 0, vrh: 0, op: 0, fare: 0, pm: 0, pmOk: true });
      a.veh += num(x['Mode VOMS']) || 0; a.upt += upt; a.vrh += vrh; a.op += op; a.fare += fare || 0;
      if (pm && !x['Passenger Miles Questionable']) a.pm += pm; else a.pmOk = false;
    });
    var r2 = function (v, d) { var f = Math.pow(10, d); return Math.round(v * f) / f; };
    return Array.from(agg.values()).filter(function (a) { return KEEP[a.mode]; }).map(function (a) {
      var hasPm = a.pmOk && a.pm > 0;
      return { agency: a.agency, city: a.city, state: a.state, ntd_id: a.ntd_id, mode: a.mode, mode_name: a.mode_name,
        vehicles_in_mode: a.veh, unlinked_trips: a.upt, vehicle_revenue_hours: a.vrh, passenger_miles: hasPm ? a.pm : null,
        operating_expenses_usd: a.op, fare_revenues_usd: a.fare,
        trips_per_revenue_hour: r2(a.upt / a.vrh, 2), cost_per_revenue_hour_usd: r2(a.op / a.vrh, 2), cost_per_trip_usd: r2(a.op / a.upt, 2),
        cost_per_passenger_mile_usd: hasPm ? r2(a.op / a.pm, 2) : null, fare_share_of_cost_pct: r2(a.fare / a.op * 100, 1) };
    });
  }
  d3.text(CSV).then(function (txt) {
    var data = fromExport(d3.csvParse(txt.replace(/^\uFEFF/, '')));
    rows = data;
    controls(); draw();
    if ('ResizeObserver' in window) new ResizeObserver(function () { draw(); }).observe(document.getElementById('fld-chart'));
    else addEventListener('resize', draw);
  }).catch(function (e) {
    if (window.console) console.error('field.js:', e);
    document.getElementById('fld-chart').textContent = 'The data file could not be loaded.';
  });
})();