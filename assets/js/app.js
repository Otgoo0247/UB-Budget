/* =========================================================
   Нийслэлийн 2027 оны төсөв — самбарын тооцоо, график, үйлдэл
   dash-lite.js (runtime) ба d3 v7 шаардана.
   ========================================================= */
(function () {
  'use strict';

  /* ---------- Тогтмол ---------- */
  var ORDER = ['ТҮГЖРЭЛ', 'АГААРЫН БОХИРДОЛ', 'ДЭД БҮТЦИЙН ХҮРТЭЭМЖ', 'ЗАСАГЛАЛ, ЭДИЙН ЗАСАГ'];
  var GNAME = {
    'ТҮГЖРЭЛ': 'Түгжрэл',
    'АГААРЫН БОХИРДОЛ': 'Агаарын бохирдол',
    'ДЭД БҮТЦИЙН ХҮРТЭЭМЖ': 'Дэд бүтцийн хүртээмж',
    'ЗАСАГЛАЛ, ЭДИЙН ЗАСАГ': 'Засаглал, эдийн засаг'
  };
  var GTABS = {
    'ТҮГЖРЭЛ': 'Авто зам · Нийтийн тээвэр · Төвлөрлийг сааруулах',
    'АГААРЫН БОХИРДОЛ': 'Хагас коксжсон түлш · Бохирдлыг бууруулах · Газар чөлөөлөлт',
    'ДЭД БҮТЦИЙН ХҮРТЭЭМЖ': 'Нийгмийн · Инженерийн дэд бүтэц · Хот нийтийн аж ахуй · Ногоон байгууламж',
    'ЗАСАГЛАЛ, ЭДИЙН ЗАСАГ': 'Засаглал · Цалин · Үнэт цаас · Дүүрэг · ҮТП · Аюулгүй байдал'
  };
  var FUNDS = [
    { key: 'НТ (Хавс.2)', label: 'Нийслэлийн төсөв', short: 'Нийслэлийн төсөв', note: 'Хавсралт 2' },
    { key: 'НЗС (Хавс.3)', label: 'Нийслэлийн замын сан', short: 'Замын сан', note: 'Хавсралт 3' },
    { key: 'ГХХС (Хавс.5)', label: 'ГХХС', short: 'ГХХС', note: 'Хавсралт 5' },
    { key: 'НОНХС (Хавс.4)', label: 'Орон нутгийн хөгжлийн сан', short: 'ОНХС', note: 'Хавсралт 4' }
  ];
  var FUND_BY_KEY = {};
  FUNDS.forEach(function (f) { FUND_BY_KEY[f.key] = f; });

  var fmt1 = d3.format(',.1f');
  var fmt0 = d3.format(',.0f');
  var pct1 = d3.format('.1f');
  var r1 = function (v) { return Math.round(v * 10) / 10; };
  var isOk = function (s) { return String(s).indexOf('✓') === 0; };
  var isMissing = function (s) { return String(s).indexOf('байхгүй') >= 0; };

  var S = window.bdState = { group: '', rec: 'diff', table: {} };

  /* ---------- 1. Тооцоолол ---------- */
  dash.calc('totals', {
    inputs: ['projects', 'tabs', 'reconcile'],
    fn: function (projects, tabs, reconcile) {
      var inv = d3.sum(projects, function (r) { return +r.amt_bn || 0; });
      var off = d3.sum(tabs, function (r) { return +r.offlist_bn || 0; });
      var cont = projects.filter(function (r) { return r.status === 'Шилжих'; });
      var neu = projects.filter(function (r) { return r.status !== 'Шилжих'; });
      return [{
        invest_bn: r1(inv), offlist_bn: r1(off), total_bn: r1(inv + off),
        n_projects: projects.length,
        n_cont: cont.length, amt_cont: r1(d3.sum(cont, function (r) { return +r.amt_bn || 0; })),
        n_new: neu.length, amt_new: r1(d3.sum(neu, function (r) { return +r.amt_bn || 0; })),
        matched: reconcile.filter(function (r) { return isOk(r.status); }).length,
        checked: reconcile.length
      }];
    }
  });

  dash.calc('by_group', {
    inputs: ['tabs'],
    fn: function (tabs) {
      var tot = d3.sum(tabs, function (r) { return (+r.invest_bn || 0) + (+r.offlist_bn || 0); });
      return ORDER.map(function (g) {
        var rows = tabs.filter(function (r) { return r.group === g; });
        var inv = d3.sum(rows, function (r) { return +r.invest_bn || 0; });
        var off = d3.sum(rows, function (r) { return +r.offlist_bn || 0; });
        return {
          group: g, n: d3.sum(rows, function (r) { return +r.n || 0; }),
          invest_bn: r1(inv), offlist_bn: r1(off), total_bn: r1(inv + off),
          share_pct: tot ? Math.round((inv + off) / tot * 1000) / 10 : 0
        };
      });
    }
  });

  dash.calc('rec_counts', {
    inputs: ['reconcile'],
    fn: function (rec) {
      var ok = rec.filter(function (r) { return isOk(r.status); }).length;
      var miss = rec.filter(function (r) { return isMissing(r.status); }).length;
      return [{ ok: ok, miss: miss, diff: rec.length - ok - miss, notok: rec.length - ok, all: rec.length }];
    }
  });

  dash.calc('fund_group', {
    inputs: ['projects'],
    fn: function (projects) {
      return FUNDS.map(function (f) {
        var rows = projects.filter(function (r) { return r.fund === f.key; });
        var seg = ORDER.map(function (g) {
          return { group: g, amt: r1(d3.sum(rows.filter(function (r) { return r.group === g; }), function (r) { return +r.amt_bn || 0; })) };
        });
        return { fund: f.key, label: f.label, note: f.note, n: rows.length, total: r1(d3.sum(seg, function (s) { return s.amt; })), seg: seg };
      });
    }
  });

  /* ---------- 2. Туслах ---------- */
  function col(g) { var i = ORDER.indexOf(g); return i >= 0 ? dash.colors[i] : 'var(--ink-2)'; }
  function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }

  function ready(el, d) {
    el.classList.toggle('dash-skeleton', d.status === 'loading');
    return d.status === 'ok' && d.data != null && (!Array.isArray(d.data) || d.data.length > 0);
  }
  function fail(el, d, msg) {
    el.replaceChildren();
    if (d.status === 'error' || d.status === 'missing') {
      var p = document.createElement('div'); p.className = 'err';
      p.textContent = msg || 'Энэ хэсгийн өгөгдлийг ачаалж чадсангүй.';
      el.append(p);
    }
  }
  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function dotEl(color) { var i = h('i', 'dot'); i.style.background = color; return i; }

  /* Өнгөт дэвсгэр дээрх бичвэрийн өнгө: цагаан эсвэл бараан, аль нь илүү тод байхаар */
  function lum(hex) {
    var c = d3.rgb(hex);
    var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function inkOn(hex) {
    var L = lum(hex);
    return (1.05 / (L + 0.05)) >= ((L + 0.05) / (lum('#0b1219') + 0.05)) ? '#ffffff' : '#0b1219';
  }

  /* Бар: суурь тал нь дөрвөлжин, өгөгдлийн төгсгөл 4px бөөрөнхий */
  function barPath(x, y, w, hgt, round) {
    if (!(w > 0)) return '';
    var r = round ? Math.min(4, hgt / 2, w) : 0;
    return 'M' + x + ',' + y + 'H' + (x + w - r) +
      (r ? 'A' + r + ',' + r + ' 0 0 1 ' + (x + w) + ',' + (y + r) : '') +
      'V' + (y + hgt - r) +
      (r ? 'A' + r + ',' + r + ' 0 0 1 ' + (x + w - r) + ',' + (y + hgt) : '') +
      'H' + x + 'Z';
  }

  /* Нимгэн сегментэн бар (8px, 2px зай, бөөрөнхий үзүүр) */
  function thinBar(el, parts) {
    el.replaceChildren();
    var tot = d3.sum(parts, function (p) { return p.v; });
    if (!tot) return;
    parts.filter(function (p) { return p.v > 0; }).forEach(function (p) {
      var i = h('i'); i.style.flex = String(p.v / tot);
      i.style.background = p.color; if (p.tint) i.style.opacity = 'var(--tint)';
      el.append(i);
    });
  }

  /* Tooltip */
  function makeTip(el) { var t = h('div', 'tip'); t.setAttribute('role', 'presentation'); el.append(t); return t; }
  function showTip(tip, el, pos, o) {
    tip.replaceChildren();
    var t = h('div', 't');
    if (o.color) t.append(dotEl(o.color));
    t.append(document.createTextNode(o.title));
    tip.append(t);
    (o.lines || []).forEach(function (l) {
      if (!l) return;
      var m = h('div', 'm'); m.append(document.createTextNode(l[0] + ': '));
      var b = h('b', null, l[1]); m.append(b); tip.append(m);
    });
    if (o.note) tip.append(h('div', 'note', o.note));
    tip.style.opacity = '1';
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var x = Math.max(0, Math.min(pos[0] + 14, el.clientWidth - tw));
    var y = pos[1] + 16;
    if (y + th > el.clientHeight + 40) y = Math.max(0, pos[1] - th - 10);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function hideTip(tip) { tip.style.opacity = '0'; }
  /* Хулгана болон гарын товчоор (focus) ижил tooltip */
  function bindTip(sel, el, tip, info) {
    sel.on('pointermove', function (ev, d) { showTip(tip, el, d3.pointer(ev, el), info(d)); })
      .on('pointerleave', function () { hideTip(tip); })
      .on('focus', function (ev, d) {
        var b = this.getBBox ? this.getBBox() : { x: 0, y: 0, width: 0, height: 0 };
        var m = this.transform && this.transform.baseVal.consolidate();
        var ty = m ? m.matrix.f : 0;
        showTip(tip, el, [Math.min(b.width * 0.5, el.clientWidth - 200), ty + b.height], info(d));
      })
      .on('blur', function () { hideTip(tip); });
  }

  /* Тэнхлэг + босоо торон шугам (дээд талд) */
  function topAxis(svg, x, H, top, ticks, fmt) {
    var g = svg.append('g').attr('aria-hidden', 'true');
    x.ticks(ticks).forEach(function (t) {
      var xx = Math.round(x(t)) + 0.5;
      g.append('line').attr('class', t === 0 ? 'basel' : 'gridl').attr('x1', xx).attr('x2', xx).attr('y1', top - 4).attr('y2', H);
      g.append('text').attr('class', 'axis-t').attr('x', xx).attr('y', top - 8)
        .attr('text-anchor', t === 0 ? 'start' : 'middle').text(fmt(t));
    });
  }

  /* Хүснэгтээр харах */
  function tableView(el, cols, rows) {
    el.replaceChildren();
    var w = h('div', 'tw'), t = h('table', 'table'), th = h('thead'), tr = h('tr'), tb = h('tbody');
    cols.forEach(function (c) { var e = h('th', c.num ? 'r' : null, c.label); tr.append(e); });
    th.append(tr); t.append(th);
    rows.forEach(function (r) {
      var row = h('tr');
      cols.forEach(function (c) {
        var v = r[c.key];
        var td = h('td', c.num ? 'r' : null, v == null ? '' : (c.num ? (c.fmt || fmt1)(+v) : String(v)));
        if (c.dot && r._color) { td.prepend(document.createTextNode(' ')); td.prepend(dotEl(r._color)); }
        row.append(td);
      });
      tb.append(row);
    });
    t.append(tb); w.append(t); el.append(w);
  }

  /* ---------- 3. Зураглал ---------- */
  function val(id, field, f) {
    return function (el) {
      var d = dash.data(id);
      if (!ready(el, d)) { el.textContent = '—'; return; }
      var v = d.data[0][field];
      el.textContent = f ? f(v) : String(v);
    };
  }

  dash.draw('lede-total', val('totals', 'total_bn', fmt1));
  dash.draw('lede-top', function (el) {
    var d = dash.data('by_group');
    if (!ready(el, d)) { el.textContent = '—'; return; }
    var top = d.data.slice().sort(function (a, b) { return b.total_bn - a.total_bn; })[0];
    el.textContent = GNAME[top.group];
  });
  dash.draw('lede-share', function (el) {
    var d = dash.data('by_group');
    if (!ready(el, d)) { el.textContent = '—'; return; }
    el.textContent = pct1(d3.max(d.data, function (r) { return r.share_pct; }));
  });
  dash.draw('k-total', val('totals', 'total_bn', fmt1));
  dash.draw('k-invest', val('totals', 'invest_bn', fmt1));
  dash.draw('k-invest2', val('totals', 'invest_bn', fmt1));
  dash.draw('k-off', val('totals', 'offlist_bn', fmt1));
  dash.draw('k-off2', val('totals', 'offlist_bn', fmt1));
  dash.draw('k-n', val('totals', 'n_projects', d3.format(',')));
  dash.draw('k-match', val('totals', 'matched'));
  dash.draw('k-checked', val('totals', 'checked'));

  /* Шилжих / шинэ төсөл */
  dash.draw('k-status-bar', function (el) {
    var d = dash.data('totals');
    if (!ready(el, d)) { el.replaceChildren(); return; }
    var r = d.data[0];
    thinBar(el, [{ v: r.amt_cont, color: 'var(--ink)' }, { v: r.amt_new, color: 'var(--ink-3)' }]);
  });
  dash.draw('k-status-legend', function (el) {
    var d = dash.data('totals');
    el.replaceChildren();
    if (!ready(el, d)) return;
    var r = d.data[0];
    [['var(--ink)', 'Шилжих ' + r.n_cont + ' · ' + fmt1(r.amt_cont)], ['var(--ink-3)', 'Шинэ ' + r.n_new + ' · ' + fmt1(r.amt_new)]].forEach(function (p) {
      var s = h('span'); var sw = h('i', 'sw'); sw.style.background = p[0]; s.append(sw, document.createTextNode(p[1])); el.append(s);
    });
  });

  /* Тулгалтын төлөв */
  function statusIcon(kind) {
    var i = h('i', 'ico', kind === 'ok' ? '✓' : (kind === 'bad' ? '✕' : '!'));
    i.style.background = kind === 'ok' ? 'var(--ok)' : (kind === 'bad' ? 'var(--bad)' : 'var(--warn)');
    i.setAttribute('aria-hidden', 'true');
    return i;
  }
  dash.draw('k-rec-bar', function (el) {
    var d = dash.data('rec_counts');
    if (!ready(el, d)) { el.replaceChildren(); return; }
    var r = d.data[0];
    thinBar(el, [{ v: r.ok, color: 'var(--ok)' }, { v: r.diff, color: 'var(--warn)' }, { v: r.miss, color: 'var(--bad)' }]);
  });
  dash.draw('k-rec-legend', function (el) {
    var d = dash.data('rec_counts');
    el.replaceChildren();
    if (!ready(el, d)) return;
    var r = d.data[0];
    [['ok', r.ok + ' таарсан'], ['warn', r.diff + ' зөрүүтэй'], ['bad', r.miss + ' жагсаалтад байхгүй']].forEach(function (p) {
      var s = h('span'); s.append(statusIcon(p[0]), document.createTextNode(p[1])); el.append(s);
    });
  });

  /* Hero: 4 бүлгийн өндөр сегментэн бар */
  dash.draw('tallbar', function (el) {
    var d = dash.data('by_group');
    if (!ready(el, d)) { el.replaceChildren(); return; }
    el.replaceChildren();
    d.data.forEach(function (r) {
      var b = h('button', 'blk');
      b.type = 'button';
      b.style.flex = String(r.total_bn);
      b.style.background = col(r.group);
      b.style.color = inkOn(col(r.group));
      b.dataset.group = r.group;
      b.setAttribute('aria-pressed', String(S.group === r.group));
      b.setAttribute('aria-label', GNAME[r.group] + ': ' + fmt1(r.total_bn) + ' тэрбум ₮, ' + pct1(r.share_pct) + '%');
      b.title = GNAME[r.group] + ' · ' + fmt1(r.total_bn) + ' тэрбум ₮ · ' + pct1(r.share_pct) + '%';
      if (S.group && S.group !== r.group) b.classList.add('dim');
      b.textContent = pct1(r.share_pct) + '%';
      b.addEventListener('click', function () { setGroup(r.group); });
      el.append(b);
    });
    /* Багтахгүй шошгыг харуулахгүй (утга нь legend, tooltip-д бий) */
    el.querySelectorAll('.blk').forEach(function (b) { if (b.scrollWidth > b.clientWidth + 1) b.textContent = ''; });
  });
  dash.draw('tall-legend', function (el) {
    el.replaceChildren();
    ORDER.forEach(function (g) {
      var li = h('li'); li.append(dotEl(col(g)), document.createTextNode(GNAME[g])); el.append(li);
    });
  });

  /* 01 Бүлгийн карт */
  dash.draw('groups', function (el) {
    var d = dash.data('by_group');
    el.replaceChildren();
    if (d.status === 'loading') {
      ORDER.forEach(function () { var s = h('div', 'gc dash-skeleton'); s.style.height = '150px'; el.append(s); });
      return;
    }
    if (!ready(el, d)) { fail(el, d); return; }
    d.data.forEach(function (r) {
      var b = h('button', 'gc'); b.type = 'button';
      b.style.setProperty('--gc', col(r.group));
      b.setAttribute('aria-pressed', String(S.group === r.group));
      var n = h('span', 'gn', r.group);
      var v = h('span', 'gv'); v.append(document.createTextNode(fmt1(r.total_bn))); v.append(h('span', 'u', 'тэрбум ₮'));
      var bar = h('span', 'thin'); bar.setAttribute('aria-hidden', 'true');
      thinBar(bar, [{ v: r.invest_bn, color: col(r.group) }, { v: r.offlist_bn, color: col(r.group), tint: true }]);
      var m = h('span', 'gm');
      m.append(h('b', null, pct1(r.share_pct) + '%'), document.createTextNode(' · ' + r.n + ' төсөл · хөрөнгө оруулалт ' + fmt1(r.invest_bn)));
      var t = h('span', 'gt', GTABS[r.group]);
      b.append(n, v, bar, m, t);
      b.addEventListener('click', function () { setGroup(r.group); });
      el.append(b);
    });
  });

  /* 02 Табаар: хэвтээ давхар бар (хөрөнгө оруулалт + урсгал зардал) */
  dash.draw('tab-chart', function (el) {
    var d = dash.data('tabs');
    if (!ready(el, d)) { fail(el, d); return; }
    var rows = d.data.filter(function (r) { return !S.group || r.group === S.group; })
      .slice().sort(function (a, b) { return (+a.order) - (+b.order); });
    if (S.table['tab-chart']) {
      tableView(el, [
        { key: 'group_n', label: 'Бүлэг', dot: true }, { key: 'tab', label: 'Таб' }, { key: 'slides', label: 'Слайд' },
        { key: 'n', label: 'Мөр', num: true, fmt: d3.format(',') },
        { key: 'invest_bn', label: 'Хөрөнгө оруулалт', num: true }, { key: 'offlist_bn', label: 'Урсгал зардал, сан', num: true },
        { key: 'total_bn', label: 'Нийт', num: true }
      ], rows.map(function (r) { return Object.assign({}, r, { group_n: GNAME[r.group], _color: col(r.group) }); }));
      return;
    }
    el.replaceChildren();
    var items = [], last = null;
    rows.forEach(function (r) { if (r.group !== last) { items.push({ head: r.group }); last = r.group; } items.push({ row: r }); });
    var W = Math.max(280, el.clientWidth || 640);
    var top = 26, hh = 34, rh = 46, bh = 16, right = 58;
    var y = top;
    items.forEach(function (it, i) { it.y = y; y += it.head ? (i ? hh + 6 : hh) : rh; });
    var H = y + 2;
    var x = d3.scaleLinear().domain([0, d3.max(rows, function (r) { return +r.total_bn; }) || 1]).nice().range([0, W - right]);
    var svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Илтгэлийн таб тус бүрийн 2027 оны дүн, тэрбум төгрөг: хөрөнгө оруулалт ба урсгал зардал');
    topAxis(svg, x, H, top, W < 480 ? 4 : 8, fmt0);
    var tip = makeTip(el);

    items.filter(function (it) { return it.head; }).forEach(function (it, i) {
      var g = svg.append('g').attr('transform', 'translate(0,' + (it.y + (i ? 6 : 0)) + ')');
      g.append('rect').attr('x', 0).attr('y', 8).attr('width', W).attr('height', 22).style('fill', 'var(--surface)');
      g.append('circle').attr('cx', 5).attr('cy', 19).attr('r', 5).style('fill', col(it.head));
      g.append('text').attr('class', 'ghd-t').attr('x', 16).attr('y', 23).text(it.head);
    });

    var rg = svg.append('g').attr('role', 'list').selectAll('g.row').data(items.filter(function (it) { return it.row; })).join('g')
      .attr('class', 'row').attr('tabindex', 0).attr('role', 'listitem')
      .attr('transform', function (it) { return 'translate(0,' + it.y + ')'; })
      .attr('aria-label', function (it) {
        var r = it.row;
        return r.tab + ': нийт ' + fmt1(+r.total_bn) + ', хөрөнгө оруулалт ' + fmt1(+r.invest_bn) + (+r.offlist_bn ? ', урсгал зардал ' + fmt1(+r.offlist_bn) : '') + ' тэрбум ₮';
      });
    rg.append('rect').attr('class', 'row-hit').attr('x', -6).attr('y', 0).attr('width', W + 6).attr('height', rh - 4).attr('rx', 6);
    rg.append('text').attr('class', 'lbl-t').attr('x', 0).attr('y', 14).text(function (it) { return it.row.tab; });
    var by = 21;
    rg.append('path').style('fill', function (it) { return col(it.row.group); })
      .attr('d', function (it) {
        var r = it.row; return barPath(0, by, x(+r.invest_bn || 0), bh, !(+r.offlist_bn > 0));
      });
    rg.append('path').attr('class', 'seg-tint').style('fill', function (it) { return col(it.row.group); })
      .attr('d', function (it) {
        var r = it.row, xi = x(+r.invest_bn || 0), gap = xi > 0 ? 2 : 0;
        return barPath(xi + gap, by, Math.max(0, x(+r.invest_bn + +r.offlist_bn) - xi - gap), bh, true);
      });
    rg.append('text').attr('class', 'val-t').attr('y', by + 12)
      .attr('x', function (it) { return x(+it.row.total_bn) + 6; })
      .text(function (it) { return fmt1(+it.row.total_bn); });

    bindTip(rg, el, tip, function (it) {
      var r = it.row;
      return {
        title: r.tab + ' · слайд ' + r.slides, color: col(r.group),
        lines: [['Хөрөнгө оруулалт', fmt1(+r.invest_bn) + ' тэрбум ₮ (' + r.n + ' мөр)'],
          +r.offlist_bn ? ['Урсгал зардал, сан', fmt1(+r.offlist_bn) + ' тэрбум ₮'] : null,
          ['Нийт', fmt1(+r.total_bn) + ' тэрбум ₮']],
        note: r.note || ''
      };
    });
  });

  /* 03 Эх үүсвэрээр: давхарласан хэвтээ бар, сегмент бүр нэг бүлэг */
  dash.draw('fund-chart', function (el) {
    var d = dash.data('fund_group');
    if (!ready(el, d)) { fail(el, d); return; }
    var rows = d.data;
    if (S.table['fund-chart']) {
      var cols = [{ key: 'label', label: 'Эх үүсвэр' }, { key: 'n', label: 'Төсөл', num: true, fmt: d3.format(',') }];
      ORDER.forEach(function (g, i) { cols.push({ key: 'g' + i, label: GNAME[g], num: true }); });
      cols.push({ key: 'total', label: 'Нийт', num: true });
      tableView(el, cols, rows.map(function (r) {
        var o = { label: r.label + ' (' + r.note + ')', n: r.n, total: r.total };
        r.seg.forEach(function (s, i) { o['g' + i] = s.amt || null; });
        return o;
      }));
      return;
    }
    el.replaceChildren();
    var W = Math.max(280, el.clientWidth || 480);
    var top = 26, rh = 54, bh = 18, right = 92;
    var H = top + rows.length * rh;
    var x = d3.scaleLinear().domain([0, d3.max(rows, function (r) { return r.total; }) || 1]).nice().range([0, W - right]);
    var svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Санхүүжилтийн эх үүсвэр тус бүрийн 2027 оны хөрөнгө оруулалт, бүлгээр');
    topAxis(svg, x, H, top, W < 420 ? 3 : 5, fmt0);
    var tip = makeTip(el);
    var rg = svg.append('g').attr('role', 'list').selectAll('g.row').data(rows).join('g')
      .attr('class', 'row').attr('tabindex', 0).attr('role', 'listitem')
      .attr('transform', function (r, i) { return 'translate(0,' + (top + i * rh + 4) + ')'; })
      .attr('aria-label', function (r) {
        return r.label + ': ' + fmt1(r.total) + ' тэрбум ₮; ' + r.seg.filter(function (s) { return s.amt; }).map(function (s) { return GNAME[s.group] + ' ' + fmt1(s.amt); }).join(', ');
      });
    rg.append('rect').attr('class', 'row-hit').attr('x', -6).attr('y', 0).attr('width', W + 6).attr('height', rh - 6).attr('rx', 6);
    rg.append('text').attr('class', 'lbl-t').attr('x', 0).attr('y', 15).text(function (r) { return r.label; })
      .append('tspan').attr('class', 'axis-t').text(function (r) { return '  ' + r.note + ' · ' + r.n + ' төсөл'; });
    var by = 23;
    rg.each(function (r) {
      var g = d3.select(this), x0 = 0;
      var segs = r.seg.filter(function (s) { return s.amt > 0; });
      segs.forEach(function (s, i) {
        var gap = i > 0 ? 2 : 0;
        var w = x(s.amt) - gap;
        g.append('path').attr('d', barPath(x0 + gap, by, Math.max(0, w), bh, i === segs.length - 1))
          .style('fill', col(s.group)).classed('dimmed', !!S.group && S.group !== s.group);
        x0 += x(s.amt);
      });
      var sel = S.group ? (r.seg.find(function (s) { return s.group === S.group; }) || { amt: 0 }).amt : null;
      g.append('text').attr('class', 'val-t').attr('x', x(r.total) + 6).attr('y', by + 13)
        .text(S.group ? (sel ? fmt1(sel) : '—') + ' / ' + fmt1(r.total) : fmt1(r.total));
    });
    bindTip(rg, el, tip, function (r) {
      return {
        title: r.label + ' · ' + r.note,
        lines: r.seg.filter(function (s) { return s.amt > 0; }).map(function (s) { return [GNAME[s.group], fmt1(s.amt) + ' (' + pct1(s.amt / r.total * 100) + '%)']; })
          .concat([['Нийт', fmt1(r.total) + ' тэрбум ₮, ' + r.n + ' төсөл']])
      };
    });
  });
  dash.draw('fund-legend', function (el) {
    el.replaceChildren();
    ORDER.forEach(function (g) { var li = h('li'); li.append(dotEl(col(g)), document.createTextNode(GNAME[g])); el.append(li); });
  });

  /* 04 Дүүргээр (бүлгийн шүүлтүүрийг дагана) */
  function districtRows() {
    var p = dash.data('projects'), pop = dash.data('district_pop');
    if (p.status !== 'ok' || pop.status !== 'ok') return { status: p.status === 'ok' ? pop.status : p.status };
    var proj = p.data.filter(function (r) { return !S.group || r.group === S.group; });
    var rows = pop.data.map(function (q) {
      var a = d3.sum(proj.filter(function (r) { return r.district === q.district; }), function (r) { return +r.amt_bn || 0; });
      return { district: q.district, amt_bn: r1(a), pop_k: +q.pop_k, per_person_k: Math.round(a * 1000 / (+q.pop_k) * 10) / 10 };
    }).sort(function (a, b) { return b.per_person_k - a.per_person_k; });
    var totA = d3.sum(rows, function (r) { return r.amt_bn; }), totP = d3.sum(rows, function (r) { return r.pop_k; });
    return { status: 'ok', rows: rows, avg: totP ? Math.round(totA * 1000 / totP * 10) / 10 : 0, total: totA };
  }
  dash.draw('d-avg', function (el) {
    var r = districtRows();
    el.textContent = r.status === 'ok' ? fmt0(r.avg) : '—';
  });
  dash.draw('district-chart', function (el) {
    var res = districtRows();
    if (res.status !== 'ok') { el.classList.toggle('dash-skeleton', res.status === 'loading'); fail(el, res); return; }
    el.classList.remove('dash-skeleton');
    var rows = res.rows, avg = res.avg;
    var main = S.group ? col(S.group) : col(ORDER[0]);
    if (S.table['district-chart']) {
      tableView(el, [
        { key: 'district', label: 'Дүүрэг' }, { key: 'amt_bn', label: 'Хөрөнгө оруулалт, тэрбум ₮', num: true },
        { key: 'pop_k', label: 'Хүн ам, мянга', num: true }, { key: 'per_person_k', label: 'Нэг хүнд, мянган ₮', num: true, fmt: fmt0 }
      ], rows);
      return;
    }
    el.replaceChildren();
    if (!res.total) {
      el.append(h('div', 'err', 'Энэ бүлэгт нэрэндээ дүүрэг заасан төсөл алга.'));
      return;
    }
    var W = Math.max(280, el.clientWidth || 480);
    var top = 30, rh = 38, bh = 14, right = 50;
    var H = top + rows.length * rh;
    var x = d3.scaleLinear().domain([0, d3.max(rows, function (r) { return r.per_person_k; }) || 1]).nice().range([0, W - right]);
    var svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Дүүрэг тус бүрийн нэг хүнд ногдох 2027 оны хөрөнгө оруулалт, мянган төгрөг');
    topAxis(svg, x, H, top, W < 420 ? 3 : 5, fmt0);
    var tip = makeTip(el);
    var rg = svg.append('g').attr('role', 'list').selectAll('g.row').data(rows).join('g')
      .attr('class', 'row').attr('tabindex', 0).attr('role', 'listitem')
      .attr('transform', function (r, i) { return 'translate(0,' + (top + i * rh + 2) + ')'; })
      .attr('aria-label', function (r) { return r.district + ': нэг хүнд ' + fmt0(r.per_person_k) + ' мянган ₮'; });
    rg.append('rect').attr('class', 'row-hit').attr('x', -6).attr('y', 0).attr('width', W + 6).attr('height', rh - 4).attr('rx', 6);
    rg.append('text').attr('class', 'lbl-t').attr('x', 0).attr('y', 13).text(function (r) { return r.district; });
    rg.append('path').attr('d', function (r) { return barPath(0, 18, x(r.per_person_k), bh, true); })
      .style('fill', function (r) { return r.per_person_k < avg ? 'var(--muted-mark)' : main; });
    rg.append('text').attr('class', 'val-t').attr('y', 18 + 11)
      .attr('x', function (r) { return x(r.per_person_k) + 6; }).text(function (r) { return fmt0(r.per_person_k); });
    /* Дундажийн лавлах шугам */
    var ax = Math.round(x(avg)) + 0.5;
    svg.append('line').attr('class', 'refl').attr('x1', ax).attr('x2', ax).attr('y1', top - 2).attr('y2', H);
    var lt = svg.append('text').attr('class', 'ref-t').attr('y', top - 8).text('дундаж ' + fmt0(avg));
    var tw = lt.node().getComputedTextLength() || 60;
    lt.attr('x', Math.max(0, Math.min(ax - tw / 2, W - tw)));
    svg.selectAll('.axis-t').filter(function () {
      var tx = +this.getAttribute('x'); return Math.abs(tx - ax) < tw / 2 + 18;
    }).remove();
    bindTip(rg, el, tip, function (r) {
      return {
        title: r.district, color: r.per_person_k < avg ? cssVar('--muted-mark') : main,
        lines: [['Нэг хүнд', fmt0(r.per_person_k) + ' мянган ₮'],
          ['Дунджаас', (r.per_person_k >= avg ? '+' : '−') + fmt0(Math.abs(r.per_person_k - avg)) + ' мянган ₮'],
          ['Хөрөнгө оруулалт', fmt1(r.amt_bn) + ' тэрбум ₮'], ['Хүн ам', fmt1(r.pop_k) + ' мянга']]
      };
    });
  });

  /* 05 Топ 10 */
  dash.draw('top-body', function (tb) {
    var d = dash.data('projects');
    tb.replaceChildren();
    if (d.status !== 'ok') {
      if (d.status === 'error' || d.status === 'missing') {
        var tr0 = h('tr'), td0 = h('td', 'err', 'Төслийн жагсаалтыг ачаалж чадсангүй.'); td0.colSpan = 5; tr0.append(td0); tb.append(tr0);
      }
      return;
    }
    var rows = d.data.filter(function (r) { return !S.group || r.group === S.group; }).slice()
      .sort(function (a, b) { return (+b.amt_bn) - (+a.amt_bn); }).slice(0, 10);
    var max = d3.max(rows, function (r) { return +r.amt_bn; }) || 1;
    rows.forEach(function (r, i) {
      var tr = h('tr'); tr.dataset.key = String(r.id);
      var c0 = h('td', 'rank', String(i + 1));
      var c1 = h('td', 'w'); var nm = h('div', null, r.name);
      var tg = h('div', 'tag'); tg.append(dotEl(col(r.group)), document.createTextNode(r.tab + ' · ' + r.status));
      c1.append(nm, tg);
      var f = FUND_BY_KEY[r.fund];
      var cF = h('td', null, f ? f.short : r.fund); cF.style.whiteSpace = 'nowrap'; cF.style.color = 'var(--ink-2)';
      var c2 = h('td', 'r'); var cb = h('div', 'cellbar'); var tr_ = h('div', 'track'); var fl = h('div', 'fill');
      fl.style.width = (+r.amt_bn / max * 100) + '%'; fl.style.background = col(r.group);
      tr_.append(fl); cb.append(tr_, h('span', null, fmt1(+r.amt_bn))); c2.append(cb);
      var c3 = h('td', 'r', fmt1(+r.cost_bn));
      tr.append(c0, c1, cF, c2, c3); tb.append(tr);
    });
  });

  /* 06 Тулгалт */
  dash.draw('r-ndiff', function (el) {
    var d = dash.data('rec_counts'); el.textContent = ready(el, d) ? String(d.data[0].notok) : '—';
  });
  dash.draw('r-nall', function (el) {
    var d = dash.data('rec_counts'); el.textContent = ready(el, d) ? String(d.data[0].all) : '—';
  });
  dash.draw('rec-body', function (tb) {
    var d = dash.data('reconcile');
    tb.replaceChildren();
    if (d.status !== 'ok') {
      if (d.status === 'error' || d.status === 'missing') {
        var tr0 = h('tr'), td0 = h('td', 'err', 'Тулгалтын өгөгдлийг ачаалж чадсангүй.'); td0.colSpan = 7; tr0.append(td0); tb.append(tr0);
      }
      return;
    }
    var num = function (v) { return v == null || v === '' ? '' : fmt1(+v); };
    d.data.filter(function (r) { return S.rec === 'all' || !isOk(r.status); }).forEach(function (r) {
      var tr = h('tr'); tr.dataset.key = r.key;
      var ok = isOk(r.status), miss = isMissing(r.status), kind = ok ? 'ok' : (miss ? 'bad' : 'warn');
      var st = h('td'); var pill = h('span', 'pill pill-' + kind);
      pill.append(statusIcon(kind), document.createTextNode(String(r.status).replace(/^✓\s*/, '')));
      st.append(pill);
      var diff = h('td', 'r' + (ok ? '' : ' d-warn'), r.diff_bn == null ? '' : d3.format('+,.1f')(+r.diff_bn).replace('-', '−'));
      tr.append(h('td', 'num', String(r.slide)), h('td', 'w', r.item), h('td', 'r', num(r.deck_bn)), h('td', 'r', num(r.list_bn)), diff, st, h('td', 'w', r.note || ''));
      tb.append(tr);
    });
  });

  /* ---------- 4. Үйлдэл ---------- */
  window.bdPaint = function () {
    document.querySelectorAll('.dot[data-c]').forEach(function (e) { e.style.background = dash.colors[+e.dataset.c]; });
  };

  function setGroup(g) {
    S.group = (S.group === g && g !== '') ? '' : g;
    document.querySelectorAll('#group-chips .chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.group === S.group)); });
    ['groups', 'tallbar', 'tab-chart', 'fund-chart', 'fund-legend', 'district-chart', 'd-avg', 'top-body'].forEach(function (id) { dash.draw(id); });
  }
  window.bdSetGroup = setGroup;

  document.querySelectorAll('#group-chips .chip').forEach(function (b) {
    b.addEventListener('click', function () { setGroup(b.dataset.group); });
  });
  document.querySelectorAll('#reconcile .chip').forEach(function (b) {
    b.addEventListener('click', function () {
      S.rec = b.dataset.mode;
      document.querySelectorAll('#reconcile .chip').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.mode === S.rec)); });
      dash.draw('rec-body');
    });
  });
  document.querySelectorAll('[data-table-for]').forEach(function (b) {
    b.addEventListener('click', function () {
      var id = b.dataset.tableFor;
      S.table[id] = !S.table[id];
      b.setAttribute('aria-pressed', String(!!S.table[id]));
      b.textContent = S.table[id] ? 'График' : 'Хүснэгтээр';
      dash.draw(id);
    });
  });
})();
