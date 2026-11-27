/* Нийслэлийн 2027 оны төсөв: самбарын тооцоо, зураглал, харилцан үйлдэл */

/* 1. Тооцоолол */
dash.calc('totals', {
  inputs: ['projects', 'tabs', 'reconcile'],
  title: 'Нийт дүн',
  description: 'Жагсаалтын хөрөнгө оруулалт, жагсаалтаас гадуурх зардал, тулгалтын тоо.',
  fn: (projects, tabs, reconcile) => {
    const inv = projects.reduce((s, r) => s + (+r.amt_bn || 0), 0);
    const off = tabs.reduce((s, r) => s + (+r.offlist_bn || 0), 0);
    return [{
      invest_bn: Math.round(inv * 10) / 10,
      offlist_bn: Math.round(off * 10) / 10,
      total_bn: Math.round((inv + off) * 10) / 10,
      n_projects: projects.length,
      matched: reconcile.filter((r) => String(r.status).indexOf('✓') === 0).length,
      checked: reconcile.length
    }];
  }
});
dash.calc('by_group', {
  inputs: ['tabs'],
  title: 'Бүлгээр нэгтгэл',
  description: 'Табуудын дүнг 4 бүлгээр нэмж, нийтэд эзлэх хувийг тооцов.',
  fn: (tabs) => {
    const m = new Map();
    tabs.forEach((r) => {
      const g = m.get(r.group) || {group: r.group, invest: 0, off: 0, n: 0};
      g.invest += +r.invest_bn || 0; g.off += +r.offlist_bn || 0; g.n += +r.n || 0;
      m.set(r.group, g);
    });
    const rows = [...m.values()];
    const tot = rows.reduce((s, r) => s + r.invest + r.off, 0);
    return rows.map((r) => ({
      group: r.group, n: r.n,
      invest_bn: Math.round(r.invest * 10) / 10,
      offlist_bn: Math.round(r.off * 10) / 10,
      total_bn: Math.round((r.invest + r.off) * 10) / 10,
      share_pct: tot ? Math.round((r.invest + r.off) / tot * 1000) / 10 : 0
    })).sort((a, b) => b.total_bn - a.total_bn);
  }
});
dash.calc('district_pc', {
  inputs: ['projects', 'district_pop'],
  title: 'Дүүргийн нэг хүнд ногдох хөрөнгө оруулалт',
  description: 'Нэрэндээ ганц дүүрэг дурдсан төслүүдийн 2027 оны дүнг дүүргийн хүн амд хуваасан (мянган ₮/хүн).',
  fn: (projects, pop) => pop.map((p) => {
    const a = projects.filter((r) => r.district === p.district).reduce((s, r) => s + (+r.amt_bn || 0), 0);
    return {district: p.district, amt_bn: Math.round(a * 10) / 10, pop_k: +p.pop_k, per_person_k: Math.round(a * 1000 / (+p.pop_k) * 10) / 10};
  }).sort((a, b) => b.per_person_k - a.per_person_k)
});
dash.calc('district_avg', {
  inputs: ['projects', 'district_pop'],
  title: 'Дүүргүүдийн дундаж, нэг хүнд',
  description: 'Дүүрэгт хамаарах нийт дүнг 9 дүүргийн нийт хүн амд хуваасан (мянган ₮/хүн).',
  fn: (projects, pop) => {
    const names = pop.map((p) => p.district);
    const a = projects.filter((r) => names.indexOf(r.district) >= 0).reduce((s, r) => s + (+r.amt_bn || 0), 0);
    const k = pop.reduce((s, p) => s + (+p.pop_k || 0), 0);
    return k ? Math.round(a * 1000 / k * 10) / 10 : 0;
  }
});
dash.calc('rec_counts', {
  inputs: ['reconcile'],
  title: 'Тулгалтын тоо',
  description: 'Зөрүүтэй болон нийт үзүүлэлтийн тоо.',
  fn: (reconcile) => [
    {kind: 'diff', n: reconcile.filter((r) => String(r.status).indexOf('✓') !== 0).length},
    {kind: 'all', n: reconcile.length}
  ]
});

/* 2. Туслах функц ба зураглал */
window.bdState = window.bdState || {group: '', rec: 'diff'};
window.bdOrder = ['ТҮГЖРЭЛ', 'АГААРЫН БОХИРДОЛ', 'ДЭД БҮТЦИЙН ХҮРТЭЭМЖ', 'ЗАСАГЛАЛ, ЭДИЙН ЗАСАГ'];
window.bdFmt = d3.format(',.1f');
window.bdCol = (g) => dash.colors[Math.max(0, window.bdOrder.indexOf(g))];

window.bdOk = function (el, d) {
  el.classList.toggle('dash-skeleton', d.status === 'loading');
  return d.status === 'ok' && d.data !== null && d.data !== undefined && (typeof d.data !== 'object' || !Array.isArray(d.data) || d.data.length > 0);
};
window.bdValue = function (id, field, fmt) {
  return function (el) {
    const d = dash.data(id);
    if (!window.bdOk(el, d)) { el.textContent = '—'; return; }
    const v = d.data[0][field];
    el.textContent = fmt ? fmt(v) : String(v);
  };
};
window.bdGroupVal = function (field, fmt) {
  return function (el) {
    const d = dash.data('by_group');
    if (!window.bdOk(el, d)) { el.textContent = '—'; return; }
    const r = d.data.find((x) => x.group === el.dataset.group);
    el.textContent = r ? (fmt ? fmt(r[field]) : String(r[field])) : '—';
  };
};
window.bdFail = function (el, d) {
  el.replaceChildren();
  if (d.status === 'error' || d.status === 'missing') {
    const p = document.createElement('div');
    p.className = 'bd-err';
    p.textContent = 'Энэ хэсгийн өгөгдлийг ачаалж чадсангүй.';
    el.append(p);
  }
};
window.bdSplit = function (el, inv, off, color) {
  el.replaceChildren();
  const t = (+inv || 0) + (+off || 0);
  if (!t) return;
  const a = document.createElement('i'); a.style.width = (inv / t * 100) + '%'; a.style.background = color;
  const b = document.createElement('i'); b.style.width = (off / t * 100) + '%'; b.style.background = color; b.style.opacity = '0.35';
  el.append(a, b);
};
window.bdTip = function (tip, el, ev, lines) {
  tip.selectAll('*').remove();
  tip.append('div').attr('class', 't').text(lines[0]);
  lines.slice(1).filter(Boolean).forEach((l) => tip.append('div').attr('class', 'm').text(l));
  const [px, py] = d3.pointer(ev, el);
  const tw = tip.node().offsetWidth;
  tip.style('left', Math.max(0, Math.min(px + 12, el.clientWidth - tw)) + 'px')
    .style('top', (py + 14) + 'px').style('opacity', 1);
};

dash.draw('lede-total', window.bdValue('totals', 'total_bn', window.bdFmt));
dash.draw('lede-top', (el) => {
  const d = dash.data('by_group');
  if (!window.bdOk(el, d)) { el.textContent = '—'; return; }
  const s = String(d.data[0].group);
  el.textContent = s.charAt(0) + s.slice(1).toLowerCase();
});
dash.draw('lede-share', window.bdValue('by_group', 'share_pct', d3.format('.1f')));
dash.draw('k-total', window.bdValue('totals', 'total_bn', window.bdFmt));
dash.draw('k-invest', window.bdValue('totals', 'invest_bn', window.bdFmt));
dash.draw('k-n', window.bdValue('totals', 'n_projects', d3.format(',')));
dash.draw('k-off', window.bdValue('totals', 'offlist_bn', window.bdFmt));
dash.draw('k-match', window.bdValue('totals', 'matched'));
dash.draw('k-checked', window.bdValue('totals', 'checked'));
dash.draw('k-split', (el) => {
  const d = dash.data('totals');
  if (!window.bdOk(el, d)) { el.replaceChildren(); return; }
  window.bdSplit(el, d.data[0].invest_bn, d.data[0].offlist_bn, dash.colors[0]);
});

dash.draw('gc-total', window.bdGroupVal('total_bn', window.bdFmt));
dash.draw('gc-share', window.bdGroupVal('share_pct', d3.format('.1f')));
dash.draw('gc-n', window.bdGroupVal('n', d3.format(',')));
dash.draw('gc-bar', (el) => {
  const d = dash.data('by_group');
  if (!window.bdOk(el, d)) { el.replaceChildren(); return; }
  const r = d.data.find((x) => x.group === el.dataset.group);
  if (r) window.bdSplit(el, r.invest_bn, r.offlist_bn, window.bdCol(r.group));
});

dash.draw('tab-chart', (el) => {
  const d = dash.data('tabs');
  if (!window.bdOk(el, d)) { window.bdFail(el, d); return; }
  el.replaceChildren();
  const sel = window.bdState.group;
  const rows = d.data.filter((r) => !sel || r.group === sel).slice().sort((a, b) => (+a.order) - (+b.order));
  const items = [];
  let last = null;
  rows.forEach((r) => { if (r.group !== last) { items.push({head: r.group}); last = r.group; } items.push({row: r}); });
  const W = Math.max(260, el.clientWidth || 600);
  const hh = 30, rh = 44, right = 64;
  let y = 0; items.forEach((it) => { it.y = y; y += it.head ? hh : rh; });
  const H = y + 4;
  const max = d3.max(rows, (r) => +r.total_bn) || 1;
  const x = d3.scaleLinear().domain([0, max]).range([0, W - right]);
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
    .attr('aria-label', 'Илтгэлийн таб тус бүрийн 2027 оны дүн, тэрбум төгрөг: хөрөнгө оруулалт ба урсгал зардал');
  const tip = d3.select(el).append('div').attr('class', 'bd-tip').style('opacity', 0);
  items.filter((it) => it.head).forEach((it, i) => {
    const g = svg.append('g').attr('transform', `translate(0,${it.y})`);
    if (i > 0) g.append('line').attr('x1', 0).attr('x2', W).attr('y1', 4).attr('y2', 4).style('stroke', 'var(--cds-chart-grid)');
    g.append('circle').attr('cx', 5).attr('cy', 20).attr('r', 4).style('fill', window.bdCol(it.head));
    g.append('text').attr('class', 'bd-ghd').attr('x', 16).attr('y', 24).text(it.head);
  });
  const rg = svg.selectAll('g.r').data(items.filter((it) => it.row)).join('g').attr('class', 'r')
    .attr('transform', (it) => `translate(0,${it.y})`);
  rg.append('rect').attr('width', W).attr('height', rh).style('fill', 'transparent');
  rg.append('text').attr('class', 'bd-lbl').attr('x', 0).attr('y', 13).text((it) => it.row.tab);
  rg.append('rect').attr('x', 0).attr('y', 19).attr('height', 14).attr('rx', 3)
    .attr('width', (it) => Math.max(0, x(+it.row.invest_bn || 0)))
    .style('fill', (it) => window.bdCol(it.row.group));
  rg.append('rect').attr('y', 19).attr('height', 14).attr('rx', 3)
    .attr('x', (it) => x(+it.row.invest_bn || 0))
    .attr('width', (it) => Math.max(0, x(+it.row.offlist_bn || 0)))
    .style('fill', (it) => window.bdCol(it.row.group)).style('opacity', 0.35);
  rg.append('text').attr('class', 'bd-val').attr('y', 30)
    .attr('x', (it) => x(+it.row.total_bn) + 6).text((it) => window.bdFmt(+it.row.total_bn));
  rg.on('pointermove', (ev, it) => {
    const r = it.row;
    window.bdTip(tip, el, ev, [r.tab + ' · слайд ' + r.slides,
      'Хөрөнгө оруулалт: ' + window.bdFmt(+r.invest_bn) + ' тэрбум ₮ (' + r.n + ' мөр)',
      (+r.offlist_bn ? 'Урсгал зардал, сан: ' + window.bdFmt(+r.offlist_bn) + ' тэрбум ₮' : ''),
      String(r.note || '')]);
  }).on('pointerleave', () => tip.style('opacity', 0));
});

dash.draw('d-avg', (el) => {
  const d = dash.data('district_avg');
  el.classList.toggle('dash-skeleton', d.status === 'loading');
  el.textContent = d.status === 'ok' && d.data !== null ? d3.format(',.0f')(d.data) : '—';
});

dash.draw('district-chart', (el) => {
  const d = dash.data('district_pc');
  const a = dash.data('district_avg');
  if (!window.bdOk(el, d)) { window.bdFail(el, d); return; }
  el.replaceChildren();
  const rows = d.data;
  const W = Math.max(260, el.clientWidth || 600);
  const rh = 40, top = 18, right = 52;
  const H = top + rows.length * rh + 4;
  const max = d3.max(rows, (r) => +r.per_person_k) || 1;
  const x = d3.scaleLinear().domain([0, max]).range([0, W - right]);
  const avg = a.status === 'ok' && a.data !== null ? +a.data : null;
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
    .attr('aria-label', 'Дүүрэг тус бүрийн нэг хүнд ногдох 2027 оны хөрөнгө оруулалт, мянган төгрөг');
  const tip = d3.select(el).append('div').attr('class', 'bd-tip').style('opacity', 0);
  const g = svg.selectAll('g.r').data(rows).join('g').attr('class', 'r')
    .attr('transform', (r, i) => `translate(0,${top + i * rh})`);
  g.append('rect').attr('width', W).attr('height', rh).style('fill', 'transparent');
  g.append('text').attr('class', 'bd-lbl').attr('x', 0).attr('y', 12).text((r) => r.district);
  g.append('rect').attr('x', 0).attr('y', 17).attr('height', 12).attr('rx', 3)
    .attr('width', (r) => Math.max(0, x(+r.per_person_k)))
    .style('fill', (r) => (avg !== null && +r.per_person_k < avg ? 'var(--cds-chart-muted)' : dash.colors[0]));
  g.append('text').attr('class', 'bd-val').attr('y', 27)
    .attr('x', (r) => x(+r.per_person_k) + 6).text((r) => d3.format(',.0f')(+r.per_person_k));
  if (avg !== null) {
    svg.append('line').attr('class', 'bd-ref').attr('x1', x(avg)).attr('x2', x(avg)).attr('y1', top - 4).attr('y2', H);
    const t = svg.append('text').attr('class', 'bd-reft').attr('y', 11).text('дундаж');
    const tw = t.node().getComputedTextLength() || 40;
    t.attr('x', Math.max(0, Math.min(x(avg) - tw / 2, W - tw)));
  }
  g.on('pointermove', (ev, r) => {
    window.bdTip(tip, el, ev, [r.district,
      'Нэг хүнд: ' + d3.format(',.0f')(r.per_person_k) + ' мянган ₮',
      'Хөрөнгө оруулалт: ' + window.bdFmt(r.amt_bn) + ' тэрбум ₮',
      'Хүн ам: ' + d3.format(',.1f')(r.pop_k) + ' мянга']);
  }).on('pointerleave', () => tip.style('opacity', 0));
});

dash.draw('top-body', (tb) => {
  const d = dash.data('projects');
  tb.replaceChildren();
  if (d.status !== 'ok') {
    if (d.status === 'error' || d.status === 'missing') {
      const tr = document.createElement('tr'); const td = document.createElement('td');
      td.colSpan = 4; td.className = 'bd-err'; td.textContent = 'Төслийн жагсаалтыг ачаалж чадсангүй.';
      tr.append(td); tb.append(tr);
    }
    return;
  }
  const sel = window.bdState.group;
  const rows = d.data.filter((r) => !sel || r.group === sel).slice()
    .sort((a, b) => (+b.amt_bn) - (+a.amt_bn)).slice(0, 10);
  const max = d3.max(rows, (r) => +r.amt_bn) || 1;
  rows.forEach((r, i) => {
    const tr = document.createElement('tr');
    tr.dataset.key = String(r.id);
    const c0 = document.createElement('td'); c0.className = 'bd-rank'; c0.textContent = String(i + 1);
    const c1 = document.createElement('td'); c1.className = 'w';
    const nm = document.createElement('div'); nm.textContent = r.name;
    const tg = document.createElement('div'); tg.className = 'bd-tag'; tg.textContent = r.tab;
    c1.append(nm, tg);
    const c2 = document.createElement('td'); c2.className = 'n bd-bar';
    const bar = document.createElement('i'); bar.style.width = (+r.amt_bn / max * 100) + '%'; bar.style.background = window.bdCol(r.group); bar.style.opacity = '0.25';
    const v = document.createElement('span'); v.textContent = window.bdFmt(+r.amt_bn);
    c2.append(bar, v);
    const c3 = document.createElement('td'); c3.className = 'n'; c3.textContent = window.bdFmt(+r.cost_bn);
    tr.append(c0, c1, c2, c3); tb.append(tr);
  });
});

dash.draw('r-ndiff', (el) => {
  const d = dash.data('rec_counts');
  if (!window.bdOk(el, d)) { el.textContent = '—'; return; }
  const r = d.data.find((x) => x.kind === 'diff'); el.textContent = r ? String(r.n) : '—';
});
dash.draw('r-nall', (el) => {
  const d = dash.data('rec_counts');
  if (!window.bdOk(el, d)) { el.textContent = '—'; return; }
  const r = d.data.find((x) => x.kind === 'all'); el.textContent = r ? String(r.n) : '—';
});

dash.draw('rec-body', (tb) => {
  const d = dash.data('reconcile');
  tb.replaceChildren();
  if (d.status !== 'ok') {
    if (d.status === 'error' || d.status === 'missing') {
      const tr = document.createElement('tr'); const td = document.createElement('td');
      td.colSpan = 7; td.className = 'bd-err'; td.textContent = 'Тулгалтын өгөгдлийг ачаалж чадсангүй.';
      tr.append(td); tb.append(tr);
    }
    return;
  }
  const onlyDiff = window.bdState.rec !== 'all';
  d.data.filter((r) => !onlyDiff || String(r.status).indexOf('✓') !== 0).forEach((r) => {
    const tr = document.createElement('tr');
    tr.dataset.key = r.key;
    const ok = String(r.status).indexOf('✓') === 0;
    const missing = String(r.status).indexOf('байхгүй') >= 0;
    const num = (v) => (v === null || v === undefined || v === '' ? '' : window.bdFmt(+v));
    const td = (t, cls) => { const c = document.createElement('td'); if (cls) c.className = cls; c.textContent = t; return c; };
    const st = document.createElement('td');
    const pill = document.createElement('span');
    pill.className = 'bd-pill ' + (ok ? 'bd-pill-ok' : (missing ? 'bd-pill-bad' : 'bd-pill-warn'));
    pill.textContent = r.status;
    st.append(pill);
    tr.append(td(String(r.slide), ''), td(r.item, 'w'), td(num(r.deck_bn), 'n'), td(num(r.list_bn), 'n'),
      td(r.diff_bn === null || r.diff_bn === undefined ? '' : d3.format('+,.1f')(+r.diff_bn), ok ? 'n' : 'n bd-diff-warn'),
      st, td(r.note, 'w'));
    tb.append(tr);
  });
});

/* 3. Харилцан үйлдэл */
window.bdPaint = function () {
  document.querySelectorAll('.bd-sw[data-c], .bd-dot[data-c]').forEach((e) => { e.style.background = dash.colors[+e.dataset.c]; });
};
window.bdSetGroup = function (g) {
  window.bdState.group = (window.bdState.group === g && g !== '') ? '' : g;
  const cur = window.bdState.group;
  document.querySelectorAll('.bd-gc').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.group === cur)));
  document.querySelectorAll('#tabs .bd-chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.group === cur)));
  dash.draw('tab-chart');
  dash.draw('top-body');
};
document.querySelectorAll('.bd-gc').forEach((b) => b.addEventListener('click', () => window.bdSetGroup(b.dataset.group)));
document.querySelectorAll('#tabs .bd-chip').forEach((b) => b.addEventListener('click', () => window.bdSetGroup(b.dataset.group)));
document.querySelectorAll('#reconcile .bd-chip').forEach((b) => b.addEventListener('click', () => {
  window.bdState.rec = b.dataset.mode;
  document.querySelectorAll('#reconcile .bd-chip').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.mode === b.dataset.mode)));
  dash.draw('rec-body');
}));
