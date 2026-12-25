/* QuantomBot - Aussehen: Hintergruende, Akzentfarbe, Regler. Wird in jeder Seite im head geladen. */
(function () {
  'use strict';
  var KEY = 'qb_look';
  var DEF = { bg: 'default', accent: '#9d8cf5', fit: 'cover', dark: 0, blur: 0, sat: 100, glass: 100, fx: 50, fy: 50, motion: 'auto', media: false };
  var PRESETS = {
    default: ['Standard', 'radial-gradient(1300px 820px at 78% -14%, rgba(157,140,245,.16), transparent 62%), radial-gradient(1000px 760px at 8% 112%, rgba(157,140,245,.10), transparent 58%), #050506'],
    plain: ['Reines Schwarz', '#050506'],
    violet: ['Quantom Violett', 'radial-gradient(60% 42% at 88% 0%, rgba(124,58,237,.62), transparent 70%), radial-gradient(55% 40% at 4% 100%, rgba(168,85,247,.40), transparent 70%), #07060c'],
    black: ['Pure Black', '#000'],
    crimson: ['Crimson Nebula', 'radial-gradient(60% 42% at 14% 0%, rgba(200,30,56,.75), transparent 70%), radial-gradient(55% 40% at 92% 100%, rgba(150,20,48,.60), transparent 70%), #07060a'],
    space: ['Deep Space', 'radial-gradient(55% 40% at 85% 0%, rgba(56,70,210,.65), transparent 70%), radial-gradient(50% 40% at 8% 100%, rgba(120,56,190,.55), transparent 70%), #05050d'],
    aurora: ['Aurora', 'radial-gradient(60% 40% at 30% 0%, rgba(24,185,120,.62), transparent 70%), radial-gradient(50% 40% at 95% 100%, rgba(36,120,210,.55), transparent 70%), #05090b'],
    ember: ['Ember', 'radial-gradient(55% 38% at 80% 0%, rgba(230,140,40,.55), transparent 70%), radial-gradient(55% 40% at 6% 100%, rgba(200,56,40,.62), transparent 70%), #080605'],
    obsidian: ['Obsidian', 'linear-gradient(160deg, #0d0d12, #060608 70%)']
  };
  var DB = 'qb_look', ST = 'media';
  function load() { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { return Object.assign({}, DEF); } }
  function hexRgb(h) { var m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return [88, 101, 242]; var n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function mix(c, t, a) { return c.map(function (v) { return Math.round(v + (t - v) * a); }); }
  var layer = null, objUrl = null;

  function apply() {
    var L = load(), r = document.documentElement, rgb = hexRgb(L.accent), lt = mix(rgb, 255, .28);
    r.style.setProperty('--accent', L.accent);
    r.style.setProperty('--accent-rgb', rgb.join(','));
    r.style.setProperty('--accent-2', 'rgb(' + lt.join(',') + ')');
    r.style.setProperty('--accent-soft', 'rgba(' + rgb.join(',') + ',.14)');
    r.style.setProperty('--glass-a', String(Math.max(0, Math.min(100, L.glass)) / 100));
    r.setAttribute('data-motion', L.motion);
    if (!layer) return;
    var p = PRESETS[L.bg] || PRESETS.default;
    layer.style.background = p[1];
    var media = layer.querySelector('.bg-media');
    if (media) {
      media.style.objectFit = L.fit; media.style.objectPosition = L.fx + '% ' + L.fy + '%';
      media.style.filter = 'blur(' + L.blur + 'px) saturate(' + L.sat + '%)';
    }
    var dk = layer.querySelector('.bg-dark'); if (dk) dk.style.background = 'rgba(0,0,0,' + (L.dark / 100).toFixed(2) + ')';
  }
  function db() { return new Promise(function (res, rej) { var q = indexedDB.open(DB, 1); q.onupgradeneeded = function () { q.result.createObjectStore(ST); }; q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); }; }); }
  function getMedia() { return db().then(function (d) { return new Promise(function (res) { var q = d.transaction(ST).objectStore(ST).get('bg'); q.onsuccess = function () { res(q.result || null); }; q.onerror = function () { res(null); }; }); }).catch(function () { return null; }); }
  function putMedia(file) { return db().then(function (d) { return new Promise(function (res, rej) { var tx = d.transaction(ST, 'readwrite'); tx.objectStore(ST).put(file, 'bg'); tx.oncomplete = res; tx.onerror = function () { rej(tx.error); }; }); }); }
  function delMedia() { return db().then(function (d) { return new Promise(function (res) { var tx = d.transaction(ST, 'readwrite'); tx.objectStore(ST).delete('bg'); tx.oncomplete = res; tx.onerror = res; }); }).catch(function () {}); }

  function showMedia(blob) {
    if (!layer) return;
    var old = layer.querySelector('.bg-media'); if (old) old.remove(); if (objUrl) { URL.revokeObjectURL(objUrl); objUrl = null; }
    if (!blob) { apply(); return; }
    objUrl = URL.createObjectURL(blob);
    var el;
    if (/^video\//.test(blob.type)) { el = document.createElement('video'); el.muted = true; el.loop = true; el.autoplay = true; el.setAttribute('playsinline', ''); el.src = objUrl; el.play && el.play().catch(function () {}); }
    else { el = document.createElement('img'); el.alt = ''; el.src = objUrl; }
    el.className = 'bg-media'; layer.insertBefore(el, layer.firstChild); apply();
  }
  function build() {
    if (layer || !document.body) return;
    layer = document.createElement('div'); layer.className = 'bg-layer';
    layer.innerHTML = '<div class="bg-dark"></div>'; document.body.insertBefore(layer, document.body.firstChild);
    apply();
    if (load().media) getMedia().then(function (b) { if (b) showMedia(b); });
  }
  apply();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();

  window.Look = {
    PRESETS: PRESETS, DEF: DEF, get: load,
    set: function (patch) { var L = Object.assign(load(), patch); try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) {} apply(); return L; },
    reset: function () { localStorage.removeItem(KEY); delMedia(); showMedia(null); apply(); },
    setMedia: function (file) { return putMedia(file).then(function () { Look.set({ media: true }); showMedia(file); }); },
    clearMedia: function () { return delMedia().then(function () { Look.set({ media: false }); showMedia(null); }); }
  };
})();
