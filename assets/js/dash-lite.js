/*
 * dash-lite.js — самбарын жижиг runtime (сангаас хамааралгүй, d3 v7-тэй ажиллана).
 *
 *   dash.calc(id, {inputs, fn})  — өгөгдлөөс тооцоолох эх үүсвэр бүртгэнэ
 *   dash.draw(id, fn)            — [data-draw="id"] элемент бүрийг зурах функц бүртгэнэ
 *   dash.draw(id)                — тухайн зургийг дахин зурна
 *   dash.data(id)                — {status: 'loading'|'ok'|'error'|'missing', data}
 *   dash.colors                  — идэвхтэй горимын (цайвар/бараан) графикийн өнгө
 *
 * Өгөгдлийн файлууд: /data/<id>.json (мөрүүдийн массив).
 */
(function () {
  'use strict';

  var DATASETS = ['projects', 'tabs', 'district_pop', 'highlights', 'offlist'];
  var DATA_DIR = 'data/';

  /* Бүлгийн өнгө CSS-ийн --g1…--g4 токеноос уншигдана (цайвар/бараан горимд тус тусдаа шалгагдсан). */
  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    return ['--g1', '--g2', '--g3', '--g4'].map(function (v) { return cs.getPropertyValue(v).trim(); });
  }

  var sources = {};
  var calcs = [];
  var draws = {};

  var dash = {
    colors: [],
    calc: function (id, spec) {
      calcs.push({ id: id, inputs: spec.inputs || [], fn: spec.fn });
      sources[id] = { status: 'loading', data: null };
    },
    draw: function (id, fn) {
      if (typeof fn === 'function') { draws[id] = fn; return; }
      run(id);
    },
    data: function (id) {
      return sources[id] || { status: 'missing', data: null };
    }
  };
  window.dash = dash;

  DATASETS.forEach(function (id) { sources[id] = { status: 'loading', data: null }; });

  function run(id) {
    var fn = draws[id];
    if (!fn) return;
    document.querySelectorAll('[data-draw="' + id + '"]').forEach(function (el) {
      try { fn(el); } catch (e) { console.error('draw ' + id, e); }
    });
  }
  function runAll() { Object.keys(draws).forEach(run); }

  function computeCalcs() {
    calcs.forEach(function (c) {
      var ins = c.inputs.map(function (i) { return dash.data(i); });
      if (ins.some(function (d) { return d.status !== 'ok'; })) {
        sources[c.id] = { status: ins.some(function (d) { return d.status === 'loading'; }) ? 'loading' : 'error', data: null };
        return;
      }
      try {
        sources[c.id] = { status: 'ok', data: c.fn.apply(null, ins.map(function (d) { return d.data; })) };
      } catch (e) {
        console.error('calc ' + c.id, e);
        sources[c.id] = { status: 'error', data: null };
      }
    });
  }

  /* ---- Өнгөний горим ---- */
  var THEME_KEY = 'ub-budget-theme';
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function storedTheme() { try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; } }
  function currentTheme() {
    var t = storedTheme();
    if (t === 'light' || t === 'dark') return t;
    return mq && mq.matches ? 'dark' : 'light';
  }
  function applyTheme() {
    var t = currentTheme();
    document.documentElement.setAttribute('data-theme', t);
    dash.colors = readColors();
    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.setAttribute('aria-pressed', String(t === 'dark'));
      btn.textContent = t === 'dark' ? '☀ Цайвар горим' : '☾ Бараан горим';
    }
    if (typeof window.bdPaint === 'function') window.bdPaint();
    runAll();
  }
  dash.toggleTheme = function () {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* хадгалах боломжгүй бол зөвхөн энэ удаад */ }
    applyTheme();
  };
  if (mq && mq.addEventListener) mq.addEventListener('change', function () { if (!storedTheme()) applyTheme(); });

  /* ---- Эхлүүлэх ---- */
  function load(id) {
    return fetch(DATA_DIR + id + '.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status + ' ' + id); return r.json(); })
      .then(function (rows) { sources[id] = { status: 'ok', data: Array.isArray(rows) ? rows : (rows.rows || []) }; })
      .catch(function (e) { console.error(e); sources[id] = { status: 'error', data: null }; });
  }

  function start() {
    var btn = document.getElementById('theme-toggle');
    if (btn) btn.addEventListener('click', dash.toggleTheme);
    applyTheme();                       // эхлээд skeleton төлөвөөр зурна
    Promise.all(DATASETS.map(load)).then(function () {
      computeCalcs();
      runAll();
    });
    var w = window.innerWidth, t = null;
    window.addEventListener('resize', function () {
      if (window.innerWidth === w) return;
      w = window.innerWidth;
      clearTimeout(t);
      t = setTimeout(function () { ['tab-chart', 'fund-chart', 'district-chart', 'tallbar', 'kind-chart'].forEach(run); }, 150);
    });
  }

  /* defer скриптүүд бүгд (app.js орно) ажилласны дараа эхэлнэ */
  if (document.readyState === 'complete') start();
  else document.addEventListener('DOMContentLoaded', start);
})();
