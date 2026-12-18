'use strict';

/* ============================================================
   Studio UGC + Pub — cœur de l'application
   API Agnes : images, texte, vision. Stockage local et IA.
   ============================================================ */

const API_BASE = 'https://apihub.agnes-ai.com/v1';
const MODEL_TEXT = 'agnes-3.0-flash';
const IMAGE_MODELS = ['agnes-image-2.5-flash', 'agnes-image-2.1-flash'];
const COOLDOWN_DEFAULT_MS = 65000;
const CONCURRENCY_PER_KEY = 2;

const LS = {
  keys: 'ugcads_keys',
  settings: 'ugcads_settings',
  brief: 'ugcads_brief',
  selection: 'ugcads_selection',
  copy: 'ugcads_copy',
  video: 'ugcads_video',
  videoJobs: 'ugcads_video_jobs'
};

const DEFAULT_SETTINGS = {
  imageModel: 'agnes-image-2.5-flash',
  minIntervalMs: 5000,
  showPrompts: false
};

const state = {
  apiKeys: [],
  settings: { ...DEFAULT_SETTINGS },
  brief: { brand: '', offer: '', audience: '', tone: 'naturel', platform: 'Instagram', notes: '' },
  models: [],
  products: [],
  library: [],
  selectedModelId: null,
  selectedProductId: null,
  currentFormat: 'ugc-selfie-bed',
  currentRatio: '9:16',
  currentQuality: '2K',
  currentCount: 2,
  formatCounts: {},
  tasks: [],
  queue: [],
  workersRunning: false,
  stopRequested: false,
  keyLastUse: {},
  keyCooldown: {},
  uidCounter: 0,
  seqCounter: 0,
  abortControllers: new Set(),
  logs: [],
  copy: null,
  copyMeta: null,
  modelMode: 'photo',
  modelPhoto: null,
  productPhoto: null,
  activeTab: 'studio',
  pickerGroup: 'ugc',
  pickerTarget: 'image',
  videoFormatId: 'ugc-selfie-bed',
  videoRatio: '9:16',
  videoMotion: 'natural',
  videoSeconds: '5',
  videoNotes: '',
  videoStill: null,
  videoStillSeq: 0,
  videoStillLoading: false,
  videoJobs: [],
  videoWorkerRunning: false
};

/* ============================== OUTILS ============================== */
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function nowTime() {
  return new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}
function sanitize(t) {
  return String(t == null ? '' : t)
    .replace(/[\u2018\u2019\u201B\u2032\u02BC]/g, "'")
    .replace(/[\u201C\u201D\u201F\u2033]/g, '"')
    .replace(/\u2013|\u2014/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0|\u202F/g, ' ');
}
function trunc(t, n) {
  if (!t) return '';
  const s = String(t).replace(/\s+/g, ' ').trim();
  return s.length <= n ? s : s.slice(0, n - 1) + '…';
}
function newId(prefix) {
  return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}
function clamp(n, a, b) {
  n = parseInt(n, 10);
  if (!isFinite(n)) n = a;
  return Math.max(a, Math.min(b, n));
}
function slugify(s) {
  return String(s || 'visuel').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'visuel';
}

/* ============================== TOAST / JOURNAL / STATUT ============================== */
let toastTimer = null;
function toast(msg, type = '', dur = 2800) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.className = 'toast visible' + (type ? ' ' + type : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast' + (type ? ' ' + type : ''); }, dur);
}
function log(msg, level = 'info') {
  state.logs.push({ t: nowTime(), level, msg: String(msg) });
  if (state.logs.length > 400) state.logs.shift();
  try { console.log('[' + level + '] ' + msg); } catch (e) {}
}
function setStatus(text, sub = '') {
  const bar = $('statusBar');
  if (!bar) return;
  $('statusText').textContent = text || '';
  $('statusSub').textContent = sub || '';
  bar.classList.add('visible');
}
function clearStatus() {
  const bar = $('statusBar');
  if (bar) bar.classList.remove('visible');
}
function setFormStatus(elId, text, cls) {
  const el = $(elId);
  if (!el) return;
  el.textContent = text || '';
  el.className = 'form-status' + (cls ? ' ' + cls : '');
}

/* ============================== IMAGES ============================== */
function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = e => resolve(e.target.result);
    r.onerror = () => reject(new Error('Lecture du fichier impossible'));
    r.readAsDataURL(file);
  });
}
function compressImage(dataUrl, maxSide = 1024, quality = 0.86) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      try {
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        const s = Math.min(1, maxSide / Math.max(w, h));
        w = Math.max(1, Math.round(w * s));
        h = Math.max(1, Math.round(h * s));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const x = c.getContext('2d');
        x.fillStyle = '#ffffff';
        x.fillRect(0, 0, w, h);
        x.drawImage(img, 0, 0, w, h);
        let url = c.toDataURL('image/jpeg', quality);
        let q = quality;
        while (url.length > 1.4 * 1024 * 1024 && q > 0.5) {
          q -= 0.08;
          url = c.toDataURL('image/jpeg', q);
        }
        resolve(url);
      } catch (e) {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
function makeThumb(dataUrl, maxSide = 340) {
  return compressImage(dataUrl, maxSide, 0.78);
}
function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl).split(',');
  const mimeMatch = /data:([^;]+)/.exec(parts[0] || '');
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const bin = atob(parts[1] || '');
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try { document.body.removeChild(a); } catch (e) {}
    URL.revokeObjectURL(url);
  }, 1500);
}
function downloadDataUrl(dataUrl, filename) {
  try {
    downloadBlob(dataUrlToBlob(dataUrl), filename);
  } catch (e) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { try { document.body.removeChild(a); } catch (er) {} }, 800);
  }
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (er) { return false; }
  }
}
async function fetchAsDataUrl(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Téléchargement HTTP ' + res.status);
  const blob = await res.blob();
  return await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Conversion impossible'));
    r.readAsDataURL(blob);
  });
}
function ratioCss(ratio) {
  const parts = String(ratio || '1:1').split(':').map(Number);
  if (parts.length !== 2 || !parts[0] || !parts[1]) return '1 / 1';
  return parts[0] + ' / ' + parts[1];
}
const RATIO_LABELS = {
  '1:1': 'square 1:1',
  '3:4': 'vertical 3:4 portrait',
  '4:3': 'horizontal 4:3',
  '16:9': 'horizontal 16:9',
  '9:16': 'vertical 9:16',
  '2:3': 'vertical 2:3 portrait',
  '3:2': 'horizontal 3:2',
  '21:9': 'ultra-wide 21:9'
};

/* ============================== STOCKAGE LOCAL ============================== */
function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    return JSON.parse(raw);
  } catch (e) { return fallback; }
}
function writeLS(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
}
function saveSettingsLS() { writeLS(LS.settings, state.settings); }
function saveBriefLS() { writeLS(LS.brief, state.brief); }
function saveSelectionLS() {
  writeLS(LS.selection, {
    modelId: state.selectedModelId,
    productId: state.selectedProductId,
    formatId: state.currentFormat,
    ratio: state.currentRatio,
    quality: state.currentQuality,
    count: state.currentCount
  });
}

// --- IndexedDB (avec repli localStorage si le navigateur refuse) ---
const DB_NAME = 'ugcads_db_v1';
let dbPromise = null;
function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise(resolve => {
    if (typeof indexedDB === 'undefined') { resolve(null); return; }
    let settled = false;
    const fail = () => { if (!settled) { settled = true; resolve(null); } };
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        ['models', 'products', 'library'].forEach(name => {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
        });
      };
      req.onsuccess = () => { if (!settled) { settled = true; resolve(req.result); } };
      req.onerror = fail;
      req.onblocked = fail;
      setTimeout(fail, 2500);
    } catch (e) { fail(); }
  });
  return dbPromise;
}
function fbKey(store) { return 'ugcads_fb_' + store; }
function fbGetAll(store) {
  try {
    const raw = localStorage.getItem(fbKey(store));
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) { return []; }
}
function fbPut(store, obj) {
  try {
    const arr = fbGetAll(store);
    const i = arr.findIndex(x => x.id === obj.id);
    if (i >= 0) arr[i] = obj; else arr.unshift(obj);
    localStorage.setItem(fbKey(store), JSON.stringify(arr));
    return true;
  } catch (e) {
    log('Stockage local saturé : impossible de sauvegarder.', 'err');
    return false;
  }
}
function fbDel(store, id) {
  try {
    const arr = fbGetAll(store).filter(x => x.id !== id);
    localStorage.setItem(fbKey(store), JSON.stringify(arr));
  } catch (e) {}
}
async function dbGetAll(store) {
  const db = await openDB();
  if (!db) return fbGetAll(store);
  return new Promise(resolve => {
    try {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve(fbGetAll(store));
    } catch (e) { resolve(fbGetAll(store)); }
  });
}
async function dbPut(store, obj) {
  const db = await openDB();
  if (!db) return fbPut(store, obj);
  return new Promise(resolve => {
    try {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(obj);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(fbPut(store, obj));
      tx.onabort = () => resolve(fbPut(store, obj));
    } catch (e) { resolve(fbPut(store, obj)); }
  });
}
async function dbDel(store, id) {
  const db = await openDB();
  if (!db) { fbDel(store, id); return true; }
  return new Promise(resolve => {
    try {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => { fbDel(store, id); resolve(true); };
    } catch (e) { fbDel(store, id); resolve(true); }
  });
}

/* ============================== CLÉS API & PACING ============================== */
function isValidKeyFormat(k) {
  return typeof k === 'string' && k.length >= 10 && k.length <= 220 && !/\s/.test(k);
}
function authHeaders(key) {
  return { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' };
}
async function quickPing(key) {
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(API_BASE + '/chat/completions', {
      method: 'POST',
      headers: authHeaders(key),
      body: JSON.stringify({ model: MODEL_TEXT, messages: [{ role: 'user', content: 'ok' }], max_tokens: 1 }),
      signal: controller.signal
    });
    clearTimeout(tid);
    if (res.status === 401 || res.status === 403) return false;
    return true;
  } catch (e) {
    return null;
  }
}
function minInterval() {
  const n = Number(state.settings.minIntervalMs);
  return isFinite(n) && n >= 1000 ? n : 5000;
}
async function acquireKey(shouldStop) {
  const stopped = typeof shouldStop === 'function' ? shouldStop : () => state.stopRequested;
  while (!stopped()) {
    const now = Date.now();
    const keys = state.apiKeys;
    if (!keys.length) throw new Error('Aucune clé API');
    let bestKey = null;
    let bestAvail = Infinity;
    for (const k of keys) {
      const lastUse = state.keyLastUse[k] || 0;
      const cooldown = state.keyCooldown[k] || 0;
      const avail = Math.max(lastUse + minInterval(), cooldown);
      if (avail < bestAvail) { bestAvail = avail; bestKey = k; }
    }
    if (!bestKey) throw new Error('Aucune clé disponible');
    const wait = bestAvail - now;
    if (wait <= 0) {
      state.keyLastUse[bestKey] = now;
      return bestKey;
    }
    await sleep(Math.min(wait, 700));
  }
  throw new Error('Arrêt');
}
function markKeyCooldown(key, ms) {
  state.keyCooldown[key] = Date.now() + ms;
}

/* ============================== API — TEXTE & VISION ============================== */
function extractContent(data) {
  const msg = data && data.choices && data.choices[0] && data.choices[0].message;
  if (!msg) return '';
  let c = msg.content;
  if (Array.isArray(c)) {
    c = c.map(x => typeof x === 'string' ? x : (x && (x.text || x.content)) || '').join('');
  }
  if (!c) c = msg.reasoning_content || '';
  return typeof c === 'string' ? c.trim() : '';
}
function parseApiError(status, text) {
  let msg = text || '';
  try {
    const j = JSON.parse(text);
    msg = (j.error && (j.error.message || j.error)) || j.message || j.detail || text;
    if (typeof msg !== 'string') msg = JSON.stringify(msg);
  } catch (e) {}
  return 'HTTP ' + status + (msg ? ' — ' + String(msg).slice(0, 240) : '');
}
async function apiChatMessages(messages, opts = {}) {
  const label = opts.label || 'IA';
  const maxAttempts = opts.maxAttempts || 6;
  let lastErr = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (state.stopRequested) throw new Error('Arrêt');
    const key = await acquireKey();
    let tid = null;
    try {
      const controller = new AbortController();
      tid = setTimeout(() => controller.abort(), 150000);
      const res = await fetch(API_BASE + '/chat/completions', {
        method: 'POST',
        headers: authHeaders(key),
        body: JSON.stringify({
          model: MODEL_TEXT,
          messages: messages,
          temperature: opts.temperature !== undefined ? opts.temperature : 0.6,
          max_tokens: opts.maxTokens || 2000
        }),
        signal: controller.signal
      });
      if (res.ok) {
        const data = await res.json();
        const content = extractContent(data);
        if (content) return content;
        lastErr = new Error('Réponse vide de l’IA');
        await sleep(1200);
        continue;
      }
      const text = await res.text().catch(() => '');
      if (res.status === 429) {
        const ra = parseInt(res.headers.get('retry-after') || '0', 10);
        const cd = ra > 0 ? ra * 1000 : COOLDOWN_DEFAULT_MS;
        markKeyCooldown(key, cd);
        log(label + ' : 429, clé en pause ' + Math.round(cd / 1000) + 's', 'warn');
        await sleep(1500);
        continue;
      }
      if (res.status === 401 || res.status === 403) {
        const err = new Error(parseApiError(res.status, text));
        err.fatal = true;
        log(label + ' : ' + err.message.slice(0, 220), 'err');
        throw err;
      }
      lastErr = new Error(parseApiError(res.status, text));
      log(label + ' : ' + lastErr.message.slice(0, 220), 'err');
      if ([400, 402, 404, 413, 415, 422].includes(res.status)) { lastErr.fatal = true; throw lastErr; }
      if (res.status >= 500) { await sleep(2500 + attempt * 1000); continue; }
      await sleep(1500);
    } catch (e) {
      if (state.stopRequested) throw new Error('Arrêt');
      if (e && e.fatal) throw e;
      if (e && e.name === 'AbortError') {
        lastErr = new Error('Délai dépassé');
        log(label + ' : délai dépassé, nouvelle tentative', 'warn');
        await sleep(1200);
        continue;
      }
      lastErr = e;
      log(label + ' : ' + (e && e.message ? e.message : 'erreur réseau'), 'warn');
      await sleep(2000);
    } finally {
      clearTimeout(tid);
    }
  }
  throw lastErr || new Error('Échec ' + label);
}
async function apiChat(system, user, label, maxTokens, temperature) {
  return apiChatMessages([
    { role: 'system', content: sanitize(system) },
    { role: 'user', content: sanitize(user) }
  ], { label, maxTokens, temperature });
}
async function apiVision(system, user, image, label, maxTokens, temperature) {
  return apiChatMessages([
    { role: 'system', content: sanitize(system) },
    { role: 'user', content: [
      { type: 'text', text: sanitize(user) },
      { type: 'image_url', image_url: { url: image } }
    ] }
  ], { label, maxTokens, temperature });
}

/* ============================== API — IMAGE ============================== */
async function apiImage(prompt, opts = {}) {
  const label = opts.label || 'Image';
  const maxAttempts = opts.maxAttempts || 8;
  const refs = (opts.images || []).filter(x => typeof x === 'string' && x.length > 0);
  const output = opts.output === 'url' ? 'url' : 'base64';
  const payload = {
    model: opts.model || state.settings.imageModel || IMAGE_MODELS[0],
    prompt: sanitize(prompt),
    size: opts.quality || state.currentQuality || '2K',
    ratio: opts.ratio || state.currentRatio || '9:16'
  };
  if (output === 'url') {
    payload.extra_body = { response_format: 'url' };
    if (refs.length) payload.extra_body.image = refs;
  } else if (refs.length) {
    payload.extra_body = { image: refs, response_format: 'b64_json' };
  } else {
    payload.return_base64 = true;
  }
  let lastErr = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (state.stopRequested) throw new Error('Arrêt');
    const key = await acquireKey();
    let tid = null;
    let controller = null;
    try {
      controller = new AbortController();
      state.abortControllers.add(controller);
      tid = setTimeout(() => controller.abort(), 300000);
      const res = await fetch(API_BASE + '/images/generations', {
        method: 'POST',
        headers: authHeaders(key),
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      if (res.ok) {
        const data = await res.json();
        const item = data && data.data && data.data[0];
        if (!item) throw new Error('Réponse sans image');
        if (output === 'url') {
          if (item.url) return item.url;
          const err = new Error('Réponse sans URL publique');
          err.fatal = true;
          throw err;
        }
        if (item.b64_json) return 'data:image/png;base64,' + item.b64_json;
        if (item.url) return item.url;
        throw new Error('Réponse sans image');
      }
      const text = await res.text().catch(() => '');
      if (res.status === 429) {
        const ra = parseInt(res.headers.get('retry-after') || '0', 10);
        const cd = ra > 0 ? ra * 1000 : (COOLDOWN_DEFAULT_MS + attempt * 10000);
        markKeyCooldown(key, cd);
        log(label + ' : 429, clé en pause ' + Math.round(cd / 1000) + 's', 'warn');
        await sleep(1200 + attempt * 500);
        continue;
      }
      if (res.status === 401 || res.status === 403) {
        const err = new Error(parseApiError(res.status, text));
        err.fatal = true;
        log(label + ' : ' + err.message.slice(0, 260), 'err');
        throw err;
      }
      lastErr = new Error(parseApiError(res.status, text));
      log(label + ' : ' + lastErr.message.slice(0, 260), 'err');
      if ([400, 402, 404, 413, 415, 422].includes(res.status)) { lastErr.fatal = true; throw lastErr; }
      await sleep(2000 + attempt * 1000);
    } catch (e) {
      if (e && e.fatal) throw e;
      if (e && e.name === 'AbortError') {
        if (state.stopRequested) throw new Error('Arrêt');
        lastErr = new Error('Délai dépassé');
        log(label + ' : délai dépassé, nouvelle tentative', 'warn');
      } else if (e && e.message === 'Arrêt') {
        throw e;
      } else {
        lastErr = e;
        log(label + ' : ' + (e && e.message ? e.message : 'erreur réseau'), 'warn');
      }
      await sleep(2000 + attempt * 1000);
    } finally {
      clearTimeout(tid);
      if (controller) state.abortControllers.delete(controller);
    }
  }
  throw lastErr || new Error('Échec de la génération d’image');
}

/* ============================== JSON ROBUSTE ============================== */
function repairJson(text) {
  if (!text) return null;
  let c = String(text).trim();
  const fm = c.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fm) c = fm[1].trim();
  const fb = c.indexOf('{');
  if (fb < 0) return null;
  c = c.slice(fb);
  const lb = c.lastIndexOf('}');
  if (lb > 0) c = c.slice(0, lb + 1);
  let out = '';
  let inS = false;
  let esc2 = false;
  for (let i = 0; i < c.length; i++) {
    const ch = c[i];
    if (esc2) {
      if ('"\\/bfnrtu'.includes(ch)) out += '\\' + ch; else out += ch;
      esc2 = false;
      continue;
    }
    if (ch === '\\') { esc2 = true; continue; }
    if (ch === '"') { inS = !inS; out += ch; continue; }
    if (inS) {
      if (ch === '\n') out += '\\n';
      else if (ch === '\r') out += '\\r';
      else if (ch === '\t') out += '\\t';
      else if (ch.charCodeAt(0) < 32) out += '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0');
      else out += ch;
      continue;
    }
    out += ch;
  }
  if (esc2) out += '\\';
  if (inS) out += '"';
  out = out.replace(/,\s*([}\]])/g, '$1');
  return out;
}
function extractJson(text) {
  const r = repairJson(text);
  if (!r) return null;
  try { return JSON.parse(r); } catch (e1) {
    try {
      let ob = 0, ok = 0, inS = false, es = false;
      for (let i = 0; i < r.length; i++) {
        const ch = r[i];
        if (es) { es = false; continue; }
        if (ch === '\\') { es = true; continue; }
        if (ch === '"') { inS = !inS; continue; }
        if (inS) continue;
        if (ch === '{') ob++; else if (ch === '}') ob--;
        else if (ch === '[') ok++; else if (ch === ']') ok--;
      }
      let b = r;
      if (inS) b += '"';
      while (ok-- > 0) b += ']';
      while (ob-- > 0) b += '}';
      return JSON.parse(b);
    } catch (e2) { return null; }
  }
}

/* ============================== PROMPTS D'ANALYSE ============================== */
const SYS_MODEL_ANALYST = `You are a forensic casting director and identity analyst for photo production.
You receive a photo of one person and produce a precise, reusable identity sheet that an image-generation model can use to recreate the SAME person in new photographs.
Describe only what is visibly true. Be concrete about shapes, colors, textures and proportions. Do not flatter, do not change the apparent age, do not guess a name, and never identify a real person.
Output ONLY one valid JSON object, no markdown, no code fence, straight quotes only.
Keys:
- sex: "female" or "male"
- age_range: short English phrase, e.g. "late twenties"
- face_dna: 90-130 words in English. Face shape, jaw, chin, cheekbones, forehead, eyes (shape, color, spacing), eyebrows, nose, lips, skin tone and texture, specific marks.
- hair_dna: 20-40 words in English. Color, length, texture, parting, style.
- body_dna: 20-40 words in English. Height impression, build, shoulders, posture.
- wardrobe_dna: 15-35 words in English. The visual style of the clothing visible (not necessarily to keep).
- vibe: 4-8 words in English describing presence and energy.
- bio: one short sentence in French for the model library card.
If several people are visible, focus on the most prominent one. If the face is partly hidden, describe what is visible and say what is hidden.`;

const SYS_MODEL_PERSONA = `Tu es directeur de casting. Tu inventes une personne fictive crédible et originale (jamais une célébrité, jamais une personne réelle identifiable) pour servir de modèle photo sur les réseaux sociaux. Tu produis sa fiche d'identité, avec les descriptions physiques en anglais pour le générateur d'images, et une bio courte en français.
Utilise la description de l'utilisateur comme source principale. Reste réaliste, adulte (au moins 21 ans si l'âge n'est pas précisé), cohérent.
Réponds uniquement avec un objet JSON valide, sans Markdown, guillemets droits.
Schéma exact:
{"sex":"female","age_range":"early thirties","face_dna":"90-130 words in English","hair_dna":"20-40 words in English","body_dna":"20-40 words in English","wardrobe_dna":"15-35 words in English","vibe":"4-8 words in English","bio":"une phrase courte en français"}`;

const SYS_PRODUCT_ANALYST = `You are a packaging and product photography expert. You receive a photo of a product and produce a reusable product DNA sheet so an image-generation model can faithfully reproduce the EXACT product in new advertising scenes.
Describe only what is visible. Never invent a brand, a certification, a claim or text that is not visible. If a label is not legible, say so.
Output ONLY one valid JSON object, no markdown, no code fence, straight quotes only.
Keys:
- product_type: short English phrase
- brand: brand name if legible, otherwise ""
- label_text: all legible text on the product, exactly as written; otherwise ""
- packaging_dna: 80-140 words in English describing exactly the physical product: type, shape, proportions, container, cap or closure, label layout, typography, colors, material and finish.
- shape_dna: 1-2 sentences in English
- colors: exact colors, short
- material: short
- size_impression: short
- key_details: array of 2 to 5 very specific details (cap color, label position, logo shape...)
- suggested_scenes: array of 3 short scene ideas in English
- avoid: one sentence in English describing what must not change
If multiple products are visible, focus on the main, front-facing product.`;

const SYS_PRODUCT_TEXT = `Tu es expert packaging et photographie produit. À partir de la description fournie par l'utilisateur, tu écris une fiche produit réutilisable pour un générateur d'images. Les descriptions physiques doivent être en anglais. N'invente pas de certifications, d'ingrédients, de marque ni de détails absents de la description. Si l'emballage n'est pas décrit, reste générique et plausible.
Réponds uniquement avec un objet JSON valide, sans Markdown, guillemets droits.
Schéma exact:
{"product_type":"...","brand":"...","label_text":"...","packaging_dna":"80-120 words in English","shape_dna":"...","colors":"...","material":"...","size_impression":"...","key_details":["...","..."],"suggested_scenes":["...","...","..."],"avoid":"..."}`;

const SYS_COPY = `Tu es un copywriter français spécialisé en publicités sociales (Instagram, TikTok, Facebook) et en contenus UGC. Tu écris comme une vraie personne : simple, concret, vivant, sans jargon d'agence.
Tu reçois les infos d'un produit, d'une marque, d'une offre, d'une audience, d'un ton et d'une plateforme. Tu produis les textes d'une publicité ou d'un post UGC.
Règles :
- Tout en français (sauf hashtags et noms de marque).
- Ne promets rien que tu ne peux pas prouver : pas de "guérit", "garanti", "100 %", ni de promesse santé, finance ou minceur.
- N'invente aucun chiffre, prix, avis client, certification ou ingrédient qui n'est pas fourni.
- Reste dans le ton demandé.
- hooks : 3 accroches courtes (moins de 12 mots), angles différents (curiosité, problème, envie ou preuve sociale).
- legends : 2 légendes prêtes à poster, 2 à 4 lignes, style UGC naturel, avec un appel à l'action intégré.
- headline : un titre très court pour le visuel (3 à 5 mots max).
- cta : une action courte (2 à 4 mots) pour un bouton.
- hashtags : 8 à 12 hashtags pertinents, sans espace, mélange général et niche.
- angles : 3 idées d'angle publicitaire ou de contenu, chacune en 5 à 10 mots.
Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, sans Markdown, avec des guillemets droits. Schéma exact :
{"hooks":["...","...","..."],"legends":["...","..."],"headline":"...","cta":"...","hashtags":["#...","..."],"angles":["...","...","..."]}`;

/* ============================== NORMALISATION DES DONNÉES ============================== */
function normalizeSex(value) {
  const s = String(value || '').toLowerCase();
  if (!s) return 'female';
  if (s === 'm' || s === 'male' || s === 'man' || s === 'homme' || s.startsWith('male')) return 'male';
  return 'female';
}
function arrOfStrings(v) {
  if (Array.isArray(v)) return v.map(x => String(x == null ? '' : x).trim()).filter(Boolean);
  if (typeof v === 'string') return v.split(/\n|;|\|/).map(s => s.trim()).filter(Boolean);
  return [];
}
function normalizeModelDNA(p) {
  p = p || {};
  const dna = {
    sex: normalizeSex(p.sex),
    age_range: String(p.age_range || p.age || '').trim(),
    face_dna: String(p.face_dna || p.face || '').trim(),
    hair_dna: String(p.hair_dna || p.hair || '').trim(),
    body_dna: String(p.body_dna || p.body || '').trim(),
    wardrobe_dna: String(p.wardrobe_dna || p.wardrobe || '').trim(),
    vibe: String(p.vibe || '').trim(),
    bio: String(p.bio || '').trim()
  };
  if (!dna.face_dna || dna.face_dna.length < 30) throw new Error('Description du visage trop courte ou illisible');
  return dna;
}
function normalizeProductDNA(p) {
  p = p || {};
  return {
    product_type: String(p.product_type || p.type || '').trim(),
    brand: String(p.brand || '').trim(),
    label_text: String(p.label_text || p.label || '').trim(),
    packaging_dna: String(p.packaging_dna || p.packaging || '').trim(),
    shape_dna: String(p.shape_dna || p.shape || '').trim(),
    colors: String(p.colors || p.color || '').trim(),
    material: String(p.material || '').trim(),
    size_impression: String(p.size_impression || p.size || '').trim(),
    key_details: arrOfStrings(p.key_details),
    suggested_scenes: arrOfStrings(p.suggested_scenes),
    avoid: String(p.avoid || '').trim()
  };
}
function basicProductDNA(fields) {
  return {
    product_type: fields.name || 'product',
    brand: fields.brand || '',
    label_text: '',
    packaging_dna: fields.details || ('A ' + (fields.name || 'product') + ' offered by ' + (fields.brand || 'the brand') + '.'),
    shape_dna: '',
    colors: '',
    material: '',
    size_impression: '',
    key_details: [],
    suggested_scenes: [],
    avoid: 'Do not change the product identity.'
  };
}

/* ============================== ANALYSES & FICHES ============================== */
async function analyzeModelPhoto(dataUrl) {
  state.stopRequested = false;
  const user = `Analyse la personne principale de cette image avec une extrême précision : visage, cheveux, corps, allure.
Réponds uniquement avec un JSON valide, sans Markdown, avec ces clés exactes : sex, age_range, face_dna, hair_dna, body_dna, wardrobe_dna, vibe, bio.
Exemple de forme (ne recopie pas les valeurs) : {"sex":"female","age_range":"early thirties","face_dna":"...","hair_dna":"...","body_dna":"...","wardrobe_dna":"...","vibe":"...","bio":"..."}`;
  const raw = await apiVision(SYS_MODEL_ANALYST, user, dataUrl, 'Analyse modèle', 2200, 0.25);
  const p = extractJson(raw);
  if (!p) { log('Analyse modèle : réponse illisible — ' + trunc(raw, 200), 'err'); throw new Error('Analyse du modèle impossible (réponse illisible).'); }
  return normalizeModelDNA(p);
}
async function createPersonaFromText(name, description) {
  state.stopRequested = false;
  const user = `Nom souhaité : ${name || '(libre)'}\nDescription fournie : ${description || '(aucune, invente une personne crédible)'}\nCrée la fiche d'identité en respectant la description. Utilise exactement les clés demandées.`;
  const raw = await apiChat(SYS_MODEL_PERSONA, user, 'Création modèle', 1800, 0.8);
  const p = extractJson(raw);
  if (!p) { log('Création modèle : réponse illisible — ' + trunc(raw, 200), 'err'); throw new Error('Création du modèle impossible (réponse illisible).'); }
  return normalizeModelDNA(p);
}
async function analyzeProductPhoto(dataUrl, meta) {
  state.stopRequested = false;
  const m = meta || {};
  const user = `Analyse le produit principal de l'image. Contexte fourni : nom="${m.name || ''}", marque="${m.brand || ''}", description="${m.details || ''}".
Transcris fidèlement ce qui est visible. Réponds uniquement avec un JSON valide avec les clés exactes : product_type, brand, label_text, packaging_dna, shape_dna, colors, material, size_impression, key_details, suggested_scenes, avoid.
Exemple de forme (ne recopie pas les valeurs) : {"product_type":"...","brand":"...","label_text":"...","packaging_dna":"...","shape_dna":"...","colors":"...","material":"...","size_impression":"...","key_details":["...","..."],"suggested_scenes":["...","...","..."],"avoid":"..."}`;
  const raw = await apiVision(SYS_PRODUCT_ANALYST, user, dataUrl, 'Analyse produit', 2200, 0.25);
  const p = extractJson(raw);
  if (!p) { log('Analyse produit : réponse illisible — ' + trunc(raw, 200), 'err'); throw new Error('Analyse du produit impossible (réponse illisible).'); }
  return normalizeProductDNA(p);
}
async function analyzeProductFromText(fields) {
  state.stopRequested = false;
  const user = `Décris ce produit pour le générateur d'images :\nNom : ${fields.name || ''}\nMarque : ${fields.brand || ''}\nPrix ou offre : ${fields.offer || ''}\nPublic : ${fields.audience || ''}\nTon : ${fields.tone || ''}\nDétails : ${fields.details || ''}\nUtilise exactement les clés demandées.`;
  const raw = await apiChat(SYS_PRODUCT_TEXT, user, 'Fiche produit', 1600, 0.5);
  const p = extractJson(raw);
  if (!p) { log('Fiche produit : réponse illisible — ' + trunc(raw, 200), 'err'); throw new Error('Fiche produit impossible (réponse illisible).'); }
  return normalizeProductDNA(p);
}

function buildModelPortraitPrompt(dna) {
  const parts = [];
  parts.push('Create a clean reference portrait photograph of this original fictional person, for use as an identity reference in future photo generation.');
  parts.push('PERSON: apparent sex ' + (dna.sex || 'female') + ', age ' + (dna.age_range || 'adult') + '.');
  if (dna.face_dna) parts.push('Face: ' + dna.face_dna);
  if (dna.hair_dna) parts.push('Hair: ' + dna.hair_dna);
  if (dna.body_dna) parts.push('Body: ' + dna.body_dna);
  if (dna.vibe) parts.push('Presence: ' + dna.vibe);
  parts.push('FRAMING: chest-up portrait, facing the camera, relaxed friendly neutral expression, face clear and unobstructed, simple plain light neutral background, soft natural daylight, 85mm lens look, natural skin texture, realistic hair, photorealistic, high detail.');
  parts.push('RULES: no props, no text, no watermark, no border, no celebrity likeness, not a real public figure. This must look like a real photograph, not a 3D render.');
  return parts.join('\n');
}

async function makeModelFromPhoto(name, dataUrl) {
  const dna = await analyzeModelPhoto(dataUrl);
  const thumb = await makeThumb(dataUrl, 340);
  return {
    id: newId('model'), name: name || 'Modèle', createdAt: Date.now(),
    source: 'photo', dna, refImage: dataUrl, thumb
  };
}
async function makeModelFromDescription(name, description) {
  const dna = await createPersonaFromText(name, description);
  let refImage = null;
  let thumb = null;
  let warning = null;
  try {
    refImage = await apiImage(buildModelPortraitPrompt(dna), { images: [], ratio: '3:4', quality: '1K', label: 'Portrait modèle' });
    if (!refImage.startsWith('data:')) refImage = await fetchAsDataUrl(refImage).catch(() => refImage);
    if (refImage.startsWith('data:')) thumb = await makeThumb(refImage, 340);
  } catch (e) {
    warning = 'Portrait de référence non généré : ' + e.message;
    log(warning, 'warn');
  }
  return {
    id: newId('model'), name: name || 'Modèle', createdAt: Date.now(),
    source: 'description', dna, refImage, thumb, description, warning
  };
}
async function makeProduct(fields, dataUrl) {
  let dna;
  let warning = null;
  if (dataUrl) {
    dna = await analyzeProductPhoto(dataUrl, fields);
  } else if (state.apiKeys.length) {
    try {
      dna = await analyzeProductFromText(fields);
    } catch (e) {
      warning = 'Fiche IA indisponible, fiche simplifiée utilisée : ' + e.message;
      log(warning, 'warn');
      dna = basicProductDNA(fields);
    }
  } else {
    dna = basicProductDNA(fields);
  }
  let thumb = null;
  if (dataUrl) thumb = await makeThumb(dataUrl, 340);
  return {
    id: newId('product'),
    name: fields.name,
    brand: fields.brand || dna.brand || '',
    offer: fields.offer || '',
    audience: fields.audience || '',
    tone: fields.tone || 'naturel',
    details: fields.details || '',
    dna,
    image: dataUrl || null,
    thumb,
    createdAt: Date.now(),
    warning
  };
}

/* ============================== BRIEF & PROMPT IMAGE ============================== */
function getSelectedModel() {
  return state.models.find(m => m.id === state.selectedModelId) || null;
}
function getSelectedProduct() {
  return state.products.find(p => p.id === state.selectedProductId) || null;
}
function effectiveBrief() {
  const p = getSelectedProduct();
  const b = state.brief || {};
  return {
    brand: (b.brand || (p && p.brand) || '').trim(),
    offer: (b.offer || (p && p.offer) || '').trim(),
    audience: (b.audience || (p && p.audience) || '').trim(),
    tone: b.tone || (p && p.tone) || 'naturel',
    platform: b.platform || 'Instagram',
    notes: (b.notes || '').trim()
  };
}
function toneText(tone) {
  return ({
    naturel: 'natural, authentic UGC tone',
    chaleureux: 'warm, friendly tone',
    fun: 'fun, playful tone',
    premium: 'premium, refined tone',
    direct: 'direct promotional tone',
    expert: 'expert, reassuring tone'
  })[tone] || tone || 'natural';
}
function collectRefs(format, model, product) {
  const out = [];
  const wanted = format.refs || [];
  for (const role of wanted) {
    if (role === 'model' && model && model.refImage) out.push({ role: 'model', dataUrl: model.refImage });
    else if (role === 'product' && product && product.image) out.push({ role: 'product', dataUrl: product.image });
  }
  return out;
}
function describeModel(model) {
  const d = (model && model.dna) || {};
  const lines = [];
  if (d.sex || d.age_range) lines.push('Apparent sex and age: ' + (d.sex || '') + (d.age_range ? ', ' + d.age_range : ''));
  if (d.face_dna) lines.push('Face (locked): ' + d.face_dna);
  if (d.hair_dna) lines.push('Hair: ' + d.hair_dna);
  if (d.body_dna) lines.push('Body: ' + d.body_dna);
  if (d.wardrobe_dna) lines.push('Usual wardrobe style (adapt to the scene): ' + d.wardrobe_dna);
  if (d.vibe) lines.push('Presence: ' + d.vibe);
  return lines.join('\n');
}
function describeProduct(product) {
  const d = (product && product.dna) || {};
  const lines = [];
  if (product && product.name) lines.push('Product name: ' + product.name);
  if (d.brand || (product && product.brand)) lines.push('Brand: ' + (d.brand || product.brand));
  if (d.product_type) lines.push('Product type: ' + d.product_type);
  if (d.label_text) lines.push('Exact text printed on the product: ' + d.label_text);
  if (d.packaging_dna) lines.push('Packaging: ' + d.packaging_dna);
  if (d.shape_dna) lines.push('Shape: ' + d.shape_dna);
  if (d.colors) lines.push('Colors: ' + d.colors);
  if (d.material) lines.push('Material: ' + d.material);
  if (d.size_impression) lines.push('Size impression: ' + d.size_impression);
  if (d.key_details && d.key_details.length) lines.push('Key details: ' + d.key_details.join('; '));
  if (d.avoid) lines.push('Do not change: ' + d.avoid);
  if (product && product.details) lines.push('Client notes: ' + product.details);
  return lines.join('\n') || ('Product: ' + ((product && product.name) || 'the product'));
}
function buildImagePrompt(format, index, model, product, brief, ratio, refs) {
  const P = [];
  P.push('Create a photorealistic image for a social-media advertisement or UGC post. Follow every instruction below.');
  P.push('');

  P.push('REFERENCE IMAGES');
  if (refs && refs.length) {
    refs.forEach((r, i) => {
      if (r.role === 'model') {
        P.push('Image ' + (i + 1) + ' is the MODEL IDENTITY REFERENCE: use the SAME person — same face shape, facial features, eyes, nose, mouth, skin tone, hair, body type and apparent age. Do not beautify, slim, whiten, age or otherwise change the face. Ignore the clothing and background of this reference unless the scene says otherwise.');
      } else {
        P.push('Image ' + (i + 1) + ' is the PRODUCT REFERENCE: reproduce this EXACT product — same packaging, shape, proportions, label layout, typography, logo, colors, materials, cap and finish. Do not redesign, relabel, resize or substitute it. Any text printed on the product must match the reference exactly; do not invent additional text.');
      }
    });
  } else {
    P.push('No image reference is attached for this request. Use the detailed identity and product descriptions below as the source of truth.');
  }
  P.push('');

  if (model) {
    P.push('PERSON IDENTITY (must stay identical)');
    P.push(describeModel(model));
    P.push('');
  }
  if (product) {
    P.push('PRODUCT (must stay identical)');
    P.push(describeProduct(product));
    P.push('');
  }

  const briefLines = [];
  if (brief.brand) briefLines.push('Brand: ' + brief.brand);
  if (product && product.name) briefLines.push('Product: ' + product.name);
  if (brief.offer) briefLines.push('Offer or price: ' + brief.offer);
  if (brief.audience) briefLines.push('Target audience: ' + brief.audience);
  if (brief.tone) briefLines.push('Tone: ' + toneText(brief.tone));
  if (brief.platform) briefLines.push('Platform: ' + brief.platform);
  if (brief.notes) briefLines.push('Extra art direction: ' + brief.notes);
  if (briefLines.length) {
    P.push('BRAND & CONTEXT');
    P.push(briefLines.join('\n'));
    P.push('Use the offer, audience and tone to guide the mood and styling. Do not render any of this text in the image.');
    P.push('');
  }

  P.push('SCENE');
  P.push(format.prompt);
  const variations = format.variations || [];
  if (variations.length) P.push('VARIATION FOR THIS IMAGE: ' + variations[index % variations.length] + '.');
  P.push('');

  P.push('OUTPUT FORMAT');
  P.push('Aspect ratio: ' + (RATIO_LABELS[ratio] || ratio) + '.');
  if (format.group === 'ugc') {
    P.push('This should feel like a real photo taken by the creator on a phone: candid, natural, believable imperfections.');
  } else {
    P.push('This is a professional static ad creative: polished, commercial, art-directed.');
  }
  P.push('');

  P.push('ABSOLUTE RULES');
  P.push('- The person must keep the exact same identity as the reference and description: face, hair, skin tone, body and apparent age.');
  P.push('- If a product reference is provided, the product must match it exactly in shape, packaging, labels, colors and proportions.');
  P.push('- If a product reference is provided, the product must be clearly visible and in sharp focus, held naturally when the scene includes hands.');
  P.push('- Do NOT add any text overlays, captions, headlines, prices, logos, watermarks, borders or interface elements. Only text printed on the product itself may appear, exactly as in the reference.');
  P.push('- Do not add extra products, extra packaging, logos or competing brands. Do not invent labels or claims.');
  P.push('- No celebrity likeness and no other identifiable real people.');
  P.push('- Natural anatomy, hands with five fingers, realistic skin texture, no plastic CGI look, no illustration unless the scene requests a graphic style.');
  P.push('- Realistic lighting and shadows, coherent reflections, believable environment.');
  P.push('- High-resolution, clean composition' + (format.group === 'ugc' ? ', authentic and candid.' : ', advertising quality.'));
  if (format.caution) P.push('- Keep the visual honest and compliant with advertising rules: no body transformation and no health claims.');
  return P.join('\n');
}

/* ============================== TÂCHES & FILE D'ATTENTE ============================== */
function checkCanGenerate(format) {
  if (!state.apiKeys.length) return 'Ajoute d’abord une clé API Agnes.';
  const product = getSelectedProduct();
  if (!product) return 'Choisis un produit (ou crée-le dans l’onglet Produits).';
  if (format.usesModel && !getSelectedModel()) return 'Choisis un modèle pour ce format (onglet Modèles).';
  return null;
}
function buildTask(format, index, seq, ratio, quality, source) {
  const model = getSelectedModel();
  const product = getSelectedProduct();
  const brief = effectiveBrief();
  const refs = collectRefs(format, model, product);
  const prompt = buildImagePrompt(format, index, model, product, brief, ratio, refs);
  return {
    uid: 'task_' + seq + '_' + Math.random().toString(36).slice(2, 7),
    seq: seq,
    formatId: format.id,
    formatName: format.name,
    formatIcon: format.icon,
    group: format.group,
    index: index,
    ratio: ratio,
    quality: quality,
    prompt: prompt,
    images: refs.map(r => r.dataUrl),
    status: 'pending',
    dataUrl: null,
    error: null,
    saved: false,
    modelName: model ? model.name : '',
    productName: product ? product.name : '',
    brand: brief.brand || '',
    offer: brief.offer || '',
    platform: brief.platform || '',
    briefNotes: brief.notes || '',
    source: source || 'single',
    createdAt: Date.now()
  };
}
function nextFormatIndex(formatId) {
  const i = state.formatCounts[formatId] || 0;
  state.formatCounts[formatId] = i + 1;
  return i;
}
function enqueueFormat(format, count, opts = {}) {
  const err = checkCanGenerate(format);
  if (err) return { ok: false, error: err };
  const n = clamp(count, 1, 20);
  const tasks = [];
  for (let i = 0; i < n; i++) {
    const ratio = opts.ratio || format.ratio || '9:16';
    const quality = opts.quality || state.currentQuality || '2K';
    const task = buildTask(format, nextFormatIndex(format.id), ++state.seqCounter, ratio, quality, 'single');
    state.tasks.push(task);
    state.queue.push(task);
    tasks.push(task);
  }
  state.stopRequested = false;
  if (typeof uiAddTasks === 'function') uiAddTasks(tasks);
  if (typeof refreshProgressUI === 'function') refreshProgressUI();
  startDraining();
  return { ok: true, tasks };
}
function enqueuePack(pack, opts = {}) {
  if (!state.apiKeys.length) return { ok: false, error: 'Ajoute d’abord une clé API Agnes.' };
  const product = getSelectedProduct();
  if (!product) return { ok: false, error: 'Choisis un produit avant de lancer un pack.' };
  const model = getSelectedModel();
  const needsModel = pack.formats.some(id => FORMAT_BY_ID[id] && FORMAT_BY_ID[id].usesModel);
  if (needsModel && !model) return { ok: false, error: 'Ce pack a besoin d’un modèle : choisis-en un dans le Studio.' };
  const tasks = [];
  for (const fid of pack.formats) {
    const format = FORMAT_BY_ID[fid];
    if (!format) continue;
    const quality = opts.quality || state.currentQuality || '2K';
    const task = buildTask(format, nextFormatIndex(format.id), ++state.seqCounter, format.ratio, quality, 'pack');
    state.tasks.push(task);
    state.queue.push(task);
    tasks.push(task);
  }
  state.stopRequested = false;
  if (typeof uiAddTasks === 'function') uiAddTasks(tasks);
  if (typeof refreshProgressUI === 'function') refreshProgressUI();
  startDraining();
  return { ok: true, tasks };
}
async function startDraining() {
  if (state.workersRunning) return;
  if (!state.queue.length) return;
  if (!state.apiKeys.length) { toast('Ajoute une clé API Agnes.', 'error'); return; }
  state.workersRunning = true;
  state.stopRequested = false;
  const nWorkers = Math.max(2, state.apiKeys.length * CONCURRENCY_PER_KEY);
  log('Démarrage de ' + nWorkers + ' worker(s) pour ' + state.queue.length + ' tâche(s).', 'api');
  if (typeof refreshProgressUI === 'function') refreshProgressUI();
  await Promise.all(Array.from({ length: nWorkers }, () => workerLoop()));
  state.workersRunning = false;
  if (state.queue.length > 0 && !state.stopRequested) {
    startDraining();
    return;
  }
  if (typeof refreshProgressUI === 'function') refreshProgressUI();
  if (!state.stopRequested) log('File terminée.', 'ok');
}
async function workerLoop() {
  while (!state.stopRequested && state.queue.length > 0) {
    const task = state.queue.shift();
    if (!task) continue;
    task.status = 'loading';
    if (typeof updateTaskCard === 'function') updateTaskCard(task);
    if (typeof refreshProgressUI === 'function') refreshProgressUI();
    try {
      let src = await apiImage(task.prompt, {
        images: task.images,
        ratio: task.ratio,
        quality: task.quality,
        label: 'Image ' + task.formatName
      });
      if (src && !src.startsWith('data:')) {
        src = await fetchAsDataUrl(src).catch(() => src);
      }
      task.dataUrl = src;
      task.status = 'done';
      log('✔ ' + task.formatName + ' #' + task.seq + ' généré', 'ok');
    } catch (e) {
      if (e && e.message === 'Arrêt') {
        task.status = 'canceled';
        task.error = 'Arrêté';
      } else {
        task.status = 'error';
        task.error = e && e.message ? e.message : 'Erreur inconnue';
        log('✘ ' + task.formatName + ' #' + task.seq + ' : ' + task.error, 'err');
      }
    }
    if (typeof updateTaskCard === 'function') updateTaskCard(task);
    if (typeof refreshProgressUI === 'function') refreshProgressUI();
  }
}
function stopGeneration() {
  state.stopRequested = true;
  const pending = state.queue.splice(0);
  pending.forEach(t => {
    t.status = 'canceled';
    t.error = 'Arrêté';
    if (typeof updateTaskCard === 'function') updateTaskCard(t);
  });
  state.abortControllers.forEach(c => { try { c.abort(); } catch (e) {} });
  state.abortControllers.clear();
  log('Génération arrêtée par l’utilisateur.', 'warn');
  if (typeof refreshProgressUI === 'function') refreshProgressUI();
}

/* ============================== TEXTES DE PUB ============================== */
function normalizeCopy(p) {
  p = p || {};
  const pick = (...keys) => {
    for (const k of keys) if (p[k] !== undefined && p[k] !== null) return p[k];
    return '';
  };
  return {
    hooks: arrOfStrings(pick('hooks', 'accroches', 'Hooks')),
    legends: arrOfStrings(pick('legends', 'legendes', 'légendes', 'Legends')),
    headline: String(pick('headline', 'titre', 'Headline') || '').trim(),
    cta: String(pick('cta', 'CTA', 'call_to_action') || '').trim(),
    hashtags: arrOfStrings(pick('hashtags', 'Hashtags')).map(h => h.startsWith('#') ? h : '#' + h),
    angles: arrOfStrings(pick('angles', 'Angles'))
  };
}
async function generateCopyText() {
  if (!state.apiKeys.length) throw new Error('Ajoute d’abord une clé API Agnes.');
  const product = getSelectedProduct();
  if (!product) throw new Error('Choisis un produit pour écrire les textes.');
  state.stopRequested = false;
  const brief = effectiveBrief();
  const model = getSelectedModel();
  const format = FORMAT_BY_ID[state.currentFormat];
  const seen = new Set();
  const formatNames = [];
  state.tasks.forEach(t => { if (t.status === 'done' && !seen.has(t.formatName)) { seen.add(t.formatName); formatNames.push(t.formatName); } });
  if (!formatNames.length && format) formatNames.push(format.name);
  const payload = {
    marque: brief.brand || '(non précisée)',
    produit: product.name,
    type_de_produit: (product.dna && product.dna.product_type) || '',
    emballage: (product.dna && product.dna.packaging_dna) || '',
    details_cles: (product.dna && product.dna.key_details) || [],
    description_client: product.details || '',
    offre_ou_prix: brief.offer || '',
    audience: brief.audience || '',
    ton: brief.tone,
    plateforme: brief.platform,
    direction_libre: brief.notes || '',
    modele: model ? ((model.dna && model.dna.bio) || model.name) : '',
    formats_utilises: formatNames
  };
  const raw = await apiChat(SYS_COPY, 'Voici le brief en JSON :\n' + JSON.stringify(payload, null, 2), 'Textes de pub', 1800, 0.85);
  const p = extractJson(raw);
  let copy;
  if (!p) {
    copy = { hooks: [], legends: [raw || 'Réponse illisible'], headline: '', cta: '', hashtags: [], angles: [], raw: true };
    log('Textes de pub : réponse non JSON, affichée telle quelle.', 'warn');
  } else {
    copy = normalizeCopy(p);
  }
  state.copy = copy;
  state.copyMeta = {
    productId: product.id,
    productName: product.name,
    brand: brief.brand,
    platform: brief.platform,
    formatNames,
    generatedAt: Date.now()
  };
  writeLS(LS.copy, { copy: state.copy, meta: state.copyMeta });
  return copy;
}
function copyToPlainText(copy, meta) {
  if (!copy) return '';
  const lines = [];
  if (meta) {
    lines.push((meta.brand || 'Marque') + ' — ' + (meta.productName || '') + (meta.platform ? ' (' + meta.platform + ')' : ''));
    lines.push('');
  }
  if (copy.hooks && copy.hooks.length) {
    lines.push('ACCROCHES');
    copy.hooks.forEach((h, i) => lines.push((i + 1) + '. ' + h));
    lines.push('');
  }
  if (copy.legends && copy.legends.length) {
    lines.push('LÉGENDES');
    copy.legends.forEach((l, i) => lines.push('--- Légende ' + (i + 1) + ' ---\n' + l));
    lines.push('');
  }
  if (copy.headline) lines.push('TITRE : ' + copy.headline);
  if (copy.cta) lines.push('CTA : ' + copy.cta);
  if (copy.hashtags && copy.hashtags.length) lines.push('HASHTAGS : ' + copy.hashtags.join(' '));
  if (copy.angles && copy.angles.length) {
    lines.push('');
    lines.push('ANGLES');
    copy.angles.forEach((a, i) => lines.push((i + 1) + '. ' + a));
  }
  return lines.join('\n').trim();
}

/* ============================== ZIP (sans dépendance) ============================== */
let crcTable = null;
function crc32(bytes) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function dataUrlBytes(dataUrl) {
  const b64 = String(dataUrl).split(',')[1] || '';
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}
function extFromDataUrl(dataUrl) {
  const head = String(dataUrl).slice(0, 40);
  if (head.includes('image/jpeg')) return '.jpg';
  if (head.includes('image/webp')) return '.webp';
  if (head.includes('image/png')) return '.png';
  return '.png';
}
function makeZipBlob(files) {
  const enc = new TextEncoder();
  const now = new Date();
  const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((Math.floor(now.getSeconds() / 2)) & 31);
  const dosDate = (((now.getFullYear() - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const nameBytes = enc.encode(f.name);
    const crc = crc32(f.data);
    const local = new Uint8Array(30 + nameBytes.length);
    const dv = new DataView(local.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(6, 0x0800, true);
    dv.setUint16(8, 0, true);
    dv.setUint16(10, dosTime, true);
    dv.setUint16(12, dosDate, true);
    dv.setUint32(14, crc, true);
    dv.setUint32(18, f.data.length, true);
    dv.setUint32(22, f.data.length, true);
    dv.setUint16(26, nameBytes.length, true);
    dv.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    chunks.push(local);
    chunks.push(f.data);
    const cd = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, f.data.length, true);
    cv.setUint32(24, f.data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);
    central.push(cd);
    offset += local.length + f.data.length;
  }
  const centralSize = central.reduce((a, b) => a + b.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, eocd], { type: 'application/zip' });
}
function buildZipFiles(items) {
  const used = new Set();
  const files = [];
  items.forEach((it, i) => {
    if (!it || !it.dataUrl || !String(it.dataUrl).startsWith('data:')) return;
    const seq = it.seq || (i + 1);
    const base = slugify((it.productName || 'produit') + '-' + (it.formatId || it.formatName || 'visuel') + '-' + String(seq).padStart(3, '0'));
    let name = base + extFromDataUrl(it.dataUrl);
    let n = 2;
    while (used.has(name)) { name = base + '-' + n + extFromDataUrl(it.dataUrl); n++; }
    used.add(name);
    files.push({ name: name, data: dataUrlBytes(it.dataUrl) });
  });
  return files;
}
function downloadZipOf(items, zipName) {
  const files = buildZipFiles(items);
  if (!files.length) { toast('Aucune image à télécharger.', 'error'); return; }
  const blob = makeZipBlob(files);
  downloadBlob(blob, zipName || 'studio-ugc-pub.zip');
  toast(files.length + ' image(s) dans le ZIP', 'success');
}

/* ============================== BIBLIOTHÈQUE ============================== */
async function saveTaskToLibrary(task) {
  if (!task.dataUrl || task.status !== 'done') return false;
  const item = {
    id: newId('lib'),
    createdAt: Date.now(),
    dataUrl: task.dataUrl,
    thumb: await makeThumb(task.dataUrl, 420),
    formatId: task.formatId,
    formatName: task.formatName,
    formatIcon: task.formatIcon,
    group: task.group,
    modelName: task.modelName,
    productName: task.productName,
    brand: task.brand,
    offer: task.offer,
    ratio: task.ratio,
    quality: task.quality,
    prompt: task.prompt,
    seq: task.seq
  };
  const ok = await dbPut('library', item);
  if (ok === false || ok === null) return false;
  state.library.unshift(item);
  task.saved = true;
  return item;
}
async function deleteLibraryItem(id) {
  await dbDel('library', id);
  state.library = state.library.filter(x => x.id !== id);
}
function formatRefs() {
  return state.currentRatio;
}

/* ============================== CHARGEMENT DES DONNÉES ============================== */
/* ============================== VIDÉO ============================== */
const VIDEO_MODEL = 'agnes-video-2.5-flash';
const VIDEO_POLL_URL = 'https://apihub.agnes-ai.com/agnesapi';

function getVideoFormat() {
  return FORMAT_BY_ID[state.videoFormatId] || FORMAT_BY_ID['ugc-selfie-bed'] || FORMATS[0];
}
function getVideoMotion() {
  return VIDEO_MOTIONS.find(m => m.id === state.videoMotion) || VIDEO_MOTIONS[0];
}
function buildVideoPrompt(format, motion, seconds, notes) {
  const P = [];
  P.push('Animate the provided first frame into a short, realistic video.');
  P.push('Start exactly from the first frame and preserve its subject, product, scene, clothing, lighting and framing.');
  P.push('');
  P.push('MOTION:');
  P.push((motion && motion.prompt) ? motion.prompt : 'Natural, understated movement with a handheld feeling.');
  if (notes && String(notes).trim()) {
    P.push('');
    P.push('EXTRA DIRECTION: ' + String(notes).trim());
  }
  P.push('');
  P.push('CONSISTENCY RULES:');
  const hasPerson = !!(format && (format.refs || []).includes('model'));
  if (hasPerson) P.push('- The person must keep the exact same identity: face, hair, skin tone, body and apparent age as the first frame.');
  P.push('- The product must keep the exact same shape, label text, colors, materials and proportions as the first frame.');
  P.push('- Keep the scene, clothing and lighting consistent with the first frame.');
  P.push('- No added text overlays, captions, subtitles, logos, watermarks, borders, UI elements or graphics.');
  P.push('- No morphing, warping, identity drift, extra limbs, extra fingers or duplicated products.');
  P.push('- Smooth, coherent motion for the entire video.');
  P.push('- The movement should look like a real video, not a slideshow or a still with a simple zoom.');
  P.push('- Duration: ' + String(seconds) + ' seconds.');
  if (format && format.group === 'ugc') P.push('- Authentic UGC style: handheld phone camera feel, natural light, subtle imperfections.');
  else P.push('- Polished commercial advertising style: steady camera, professional lighting.');
  return P.join('\n');
}
function saveVideoSettingsLS() {
  writeLS(LS.video, {
    formatId: state.videoFormatId,
    ratio: state.videoRatio,
    motion: state.videoMotion,
    seconds: state.videoSeconds,
    notes: state.videoNotes
  });
}
function saveVideoJobsLS() {
  writeLS(LS.videoJobs, state.videoJobs);
}
function trimVideoJobs() {
  const isActive = j => ['queued', 'submitting', 'processing'].includes(j.status);
  const active = state.videoJobs.filter(isActive);
  const inactive = state.videoJobs.filter(j => !isActive(j));
  inactive.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const keepIds = new Set(active.map(j => j.id).concat(inactive.slice(0, 20).map(j => j.id)));
  state.videoJobs = state.videoJobs.filter(j => keepIds.has(j.id));
}
function loadVideoSettingsAndJobs() {
  const sv = readLS(LS.video, null);
  if (sv && typeof sv === 'object') {
    if (sv.formatId && FORMAT_BY_ID[sv.formatId]) state.videoFormatId = sv.formatId;
    if (sv.ratio && VIDEO_RATIOS.includes(sv.ratio)) state.videoRatio = sv.ratio;
    if (sv.motion && VIDEO_MOTIONS.some(m => m.id === sv.motion)) state.videoMotion = sv.motion;
    if (sv.seconds && VIDEO_DURATIONS.includes(String(sv.seconds))) state.videoSeconds = String(sv.seconds);
    if (typeof sv.notes === 'string') state.videoNotes = sv.notes;
  }
  const vf = getVideoFormat();
  state.videoFormatId = vf.id;
  if (!VIDEO_RATIOS.includes(state.videoRatio)) state.videoRatio = vf.ratio;
  if (!VIDEO_MOTIONS.some(m => m.id === state.videoMotion)) state.videoMotion = VIDEO_MOTIONS[0].id;
  if (!VIDEO_DURATIONS.includes(String(state.videoSeconds))) state.videoSeconds = '5';
  saveVideoSettingsLS();

  const savedJobs = readLS(LS.videoJobs, []);
  if (Array.isArray(savedJobs)) {
    state.videoJobs = savedJobs.filter(j => j && typeof j === 'object' && j.id).map(j => {
      const job = { ...j };
      if (!['queued', 'submitting', 'processing', 'completed', 'failed'].includes(job.status)) job.status = 'failed';
      if (!job.createdAt) job.createdAt = Date.now();
      if (job.status === 'queued' || job.status === 'submitting') {
        job.status = 'failed';
        job.error = "Envoi interrompu avant confirmation. Vérifie sur ton compte Agnes si une vidéo a été créée avant de relancer.";
      }
      if (job.status === 'processing' && !job.videoId) {
        job.status = 'failed';
        job.error = "Identifiant vidéo manquant.";
      }
      if (job.status === 'completed' && !job.url) {
        job.status = 'failed';
        job.error = "La vidéo est terminée mais aucune adresse n’a été reçue.";
      }
      job.model = job.model || VIDEO_MODEL;
      job.progress = Number.isFinite(Number(job.progress)) ? Number(job.progress) : (job.status === 'completed' ? 100 : 0);
      return job;
    });
    trimVideoJobs();
    saveVideoJobsLS();
  }
}
function findVideoJob(id) {
  return state.videoJobs.find(j => j.id === id) || null;
}
function hasActiveVideoJob() {
  return state.videoJobs.some(j => ['queued', 'submitting', 'processing'].includes(j.status));
}
async function apiVideoCreate(job) {
  // En mode keyframe, l'API refuse aspect_ratio : le format de la vidéo
  // suit automatiquement celui de l'image de départ (first_frame).
  const payload = {
    model: job.model || VIDEO_MODEL,
    prompt: sanitize(job.prompt),
    seconds: String(job.seconds),
    mode: 'keyframe',
    size: '720P',
    first_frame: job.stillUrl,
    n: 1
  };
  let attempts = 0;
  while (attempts < 5) {
    attempts++;
    if (!state.apiKeys.length) throw new Error('Aucune clé API');
    const key = await acquireKey(() => false);
    let timer = null;
    let controller = null;
    try {
      controller = new AbortController();
      timer = setTimeout(() => controller.abort(), 120000);
      const res = await fetch(API_BASE + '/videos', {
        method: 'POST',
        headers: authHeaders(key),
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      const text = await res.text().catch(() => '');
      if (res.ok) {
        let data = null;
        try { data = JSON.parse(text); } catch (e) {}
        if (!data || !data.video_id) {
          const err = new Error("L’API n’a pas renvoyé d’identifiant vidéo. Vérifie sur ton compte Agnes avant de relancer.");
          err.fatal = true;
          throw err;
        }
        return data;
      }
      if (res.status === 429) {
        const ra = parseInt(res.headers.get('retry-after') || '0', 10);
        const cd = ra > 0 ? ra * 1000 : COOLDOWN_DEFAULT_MS;
        markKeyCooldown(key, cd);
        log('Vidéo : 429, clé en pause ' + Math.round(cd / 1000) + 's', 'warn');
        await sleep(1500 + attempts * 600);
        continue;
      }
      let msg = parseApiError(res.status, text);
      if (res.status >= 500) msg += " — La tâche a peut-être été créée. Vérifie sur ton compte Agnes avant de relancer.";
      const err = new Error(msg);
      err.fatal = true;
      throw err;
    } catch (e) {
      if (e && e.fatal) throw e;
      if (e && e.message === 'Aucune clé API') throw e;
      if (e && e.name === 'AbortError') {
        throw new Error("Délai dépassé à l’envoi de la vidéo. La tâche a peut-être été créée : vérifie sur ton compte Agnes avant de relancer.");
      }
      throw new Error((e && e.message ? e.message : 'Erreur réseau') + " — La tâche a peut-être été créée : vérifie sur ton compte Agnes avant de relancer.");
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("Impossible d’envoyer la vidéo (limite de débit).");
}
async function apiVideoPoll(job, onUpdate) {
  const url = VIDEO_POLL_URL + '?video_id=' + encodeURIComponent(job.videoId) + '&model_name=' + encodeURIComponent(job.model || VIDEO_MODEL);
  let lastRemoteStatus = '';
  while (true) {
    if (!state.apiKeys.length) throw new Error('Aucune clé API');
    const key = await acquireKey(() => false);
    let timer = null;
    let controller = null;
    try {
      controller = new AbortController();
      timer = setTimeout(() => controller.abort(), 120000);
      const res = await fetch(url, {
        method: 'GET',
        headers: { 'Authorization': 'Bearer ' + key },
        signal: controller.signal
      });
      if (res.ok) {
        const data = await res.json();
        const st = String(data.status || '');
        const prog = Number(data.progress);
        if (Number.isFinite(prog)) job.progress = Math.max(0, Math.min(100, prog));
        if (st !== lastRemoteStatus) {
          if (st) log('Vidéo ' + job.id + ' : ' + st + ' (' + Math.round(job.progress || 0) + '%)', 'api');
          lastRemoteStatus = st;
        }
        if (onUpdate) onUpdate(job, data);
        if (st === 'completed') {
          if (!data.url) {
            const err = new Error("Vidéo terminée mais aucune adresse reçue.");
            err.fatal = true;
            throw err;
          }
          return data;
        }
        if (st === 'failed') {
          let em = "La génération vidéo a échoué.";
          if (data.error) em = data.error.message || data.error;
          const err = new Error(String(em));
          err.fatal = true;
          throw err;
        }
        await sleep(4500);
        continue;
      }
      const text = await res.text().catch(() => '');
      if (res.status === 429) {
        const ra = parseInt(res.headers.get('retry-after') || '0', 10);
        const cd = ra > 0 ? ra * 1000 : COOLDOWN_DEFAULT_MS;
        markKeyCooldown(key, cd);
        log('Vidéo (suivi) : 429, clé en pause ' + Math.round(cd / 1000) + 's', 'warn');
        await sleep(2500);
        continue;
      }
      if (res.status === 401 || res.status === 403) {
        const err = new Error(parseApiError(res.status, text));
        err.fatal = true;
        throw err;
      }
      if (res.status === 404) {
        const err = new Error("Tâche vidéo introuvable (404).");
        err.fatal = true;
        throw err;
      }
      log('Vidéo (suivi) : HTTP ' + res.status + ' — nouvelle tentative', 'warn');
      await sleep(4500);
    } catch (e) {
      if (e && e.fatal) throw e;
      if (e && e.message === 'Aucune clé API') throw e;
      if (e && e.name === 'AbortError') {
        log('Vidéo (suivi) : délai dépassé, nouvelle tentative', 'warn');
        await sleep(3000);
        continue;
      }
      log('Vidéo (suivi) : ' + (e && e.message ? e.message : 'erreur réseau') + ' — nouvelle tentative', 'warn');
      await sleep(4500);
      continue;
    } finally {
      clearTimeout(timer);
    }
  }
}
async function startVideoWorker() {
  if (state.videoWorkerRunning) return;
  if (!state.apiKeys.length) return;
  if (!state.videoJobs.some(j => ['queued', 'submitting', 'processing'].includes(j.status))) return;
  state.videoWorkerRunning = true;
  try {
    while (true) {
      if (!state.apiKeys.length) break;
      const job = state.videoJobs.find(j => ['queued', 'submitting', 'processing'].includes(j.status));
      if (!job) break;
      if (job.status === 'queued') {
        job.status = 'submitting';
        job.error = null;
        saveVideoJobsLS();
        if (typeof updateVideoJobCard === 'function') updateVideoJobCard(job);
        if (typeof refreshVideoActionButtons === 'function') refreshVideoActionButtons();
        try {
          const created = await apiVideoCreate(job);
          job.videoId = created.video_id;
          job.model = created.model || job.model || VIDEO_MODEL;
          job.status = 'processing';
          job.progress = Number.isFinite(Number(created.progress)) ? Number(created.progress) : 0;
          job.startedAt = Date.now();
          saveVideoJobsLS();
          if (typeof updateVideoJobCard === 'function') updateVideoJobCard(job);
          if (typeof refreshVideoActionButtons === 'function') refreshVideoActionButtons();
          log('Vidéo ' + job.id + ' envoyée : ' + job.videoId, 'api');
        } catch (e) {
          if (e && e.message === 'Aucune clé API') {
            job.status = 'queued';
            saveVideoJobsLS();
            if (typeof updateVideoJobCard === 'function') updateVideoJobCard(job);
            break;
          }
          job.status = 'failed';
          job.error = e && e.message ? e.message : "Échec de l’envoi";
          saveVideoJobsLS();
          if (typeof updateVideoJobCard === 'function') updateVideoJobCard(job);
          if (typeof refreshVideoActionButtons === 'function') refreshVideoActionButtons();
          log('Vidéo ' + job.id + ' : échec envoi — ' + job.error, 'err');
          continue;
        }
      }
      if (job.status === 'submitting') {
        job.status = 'failed';
        job.error = "Envoi interrompu avant confirmation. Vérifie sur ton compte Agnes si une vidéo a été créée avant de relancer.";
        saveVideoJobsLS();
        if (typeof updateVideoJobCard === 'function') updateVideoJobCard(job);
        if (typeof refreshVideoActionButtons === 'function') refreshVideoActionButtons();
        continue;
      }
      if (job.status === 'processing') {
        if (!job.videoId) {
          job.status = 'failed';
          job.error = "Identifiant vidéo manquant.";
          saveVideoJobsLS();
          if (typeof updateVideoJobCard === 'function') updateVideoJobCard(job);
          continue;
        }
        try {
          const result = await apiVideoPoll(job, function (j, data) {
            saveVideoJobsLS();
            if (typeof updateVideoJobCard === 'function') updateVideoJobCard(j);
          });
          job.url = result.url;
          job.status = 'completed';
          job.progress = 100;
          job.completedAt = Date.now();
          job.error = null;
          saveVideoJobsLS();
          if (typeof updateVideoJobCard === 'function') updateVideoJobCard(job);
          if (typeof refreshVideoActionButtons === 'function') refreshVideoActionButtons();
          log('Vidéo prête : ' + job.id, 'ok');
          toast('Vidéo prête : ' + (job.formatName || 'UGC'), 'success', 4500);
        } catch (e) {
          if (e && e.message === 'Aucune clé API') {
            saveVideoJobsLS();
            if (typeof updateVideoJobCard === 'function') updateVideoJobCard(job);
            break;
          }
          job.status = 'failed';
          job.error = e && e.message ? e.message : "Échec de la génération";
          saveVideoJobsLS();
          if (typeof updateVideoJobCard === 'function') updateVideoJobCard(job);
          if (typeof refreshVideoActionButtons === 'function') refreshVideoActionButtons();
          log('Vidéo ' + job.id + ' : échec — ' + job.error, 'err');
          toast('Vidéo échouée : ' + job.error, 'error', 5000);
        }
      }
    }
  } finally {
    state.videoWorkerRunning = false;
    if (typeof refreshVideoActionButtons === 'function') refreshVideoActionButtons();
    if (typeof updateVideoKeyWarning === 'function') updateVideoKeyWarning();
  }
}

async function initAppData() {
  // Réglages
  const savedSettings = readLS(LS.settings, {});
  state.settings = { ...DEFAULT_SETTINGS, ...(savedSettings && typeof savedSettings === 'object' ? savedSettings : {}) };
  if (!IMAGE_MODELS.includes(state.settings.imageModel)) state.settings.imageModel = IMAGE_MODELS[0];

  // Clés (avec reprise éventuelle de l'ancien Visual.Studio)
  let keys = readLS(LS.keys, []);
  if (!Array.isArray(keys) || !keys.length) {
    const legacy = readLS('vs2_keys', []);
    if (Array.isArray(legacy) && legacy.length) keys = legacy;
  }
  state.apiKeys = (Array.isArray(keys) ? keys : []).filter(k => typeof k === 'string' && k.length > 5);

  // Brief
  const savedBrief = readLS(LS.brief, {});
  state.brief = { ...state.brief, ...(savedBrief && typeof savedBrief === 'object' ? savedBrief : {}) };

  // Sélection
  const savedSel = readLS(LS.selection, null);
  if (savedSel && typeof savedSel === 'object') {
    if (Object.prototype.hasOwnProperty.call(savedSel, 'modelId')) state.selectedModelId = savedSel.modelId;
    if (Object.prototype.hasOwnProperty.call(savedSel, 'productId')) state.selectedProductId = savedSel.productId;
    if (savedSel.formatId && FORMAT_BY_ID[savedSel.formatId]) state.currentFormat = savedSel.formatId;
    if (savedSel.ratio) state.currentRatio = savedSel.ratio;
    if (savedSel.quality) state.currentQuality = savedSel.quality;
    if (savedSel.count) state.currentCount = clamp(savedSel.count, 1, 20);
  }

  // Textes de pub
  const savedCopy = readLS(LS.copy, null);
  if (savedCopy && savedCopy.copy) {
    state.copy = savedCopy.copy;
    state.copyMeta = savedCopy.meta || null;
  }

  // Bibliothèques
  const [models, products, library] = await Promise.all([
    dbGetAll('models'),
    dbGetAll('products'),
    dbGetAll('library')
  ]);
  state.models = (models || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  state.products = (products || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  state.library = (library || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  // Validation des sélections
  if (state.selectedModelId && !state.models.some(m => m.id === state.selectedModelId)) state.selectedModelId = null;
  if (state.selectedProductId && !state.products.some(p => p.id === state.selectedProductId)) state.selectedProductId = null;
  if (state.selectedModelId === undefined) state.selectedModelId = null;
  if (state.selectedProductId === undefined) state.selectedProductId = null;

  const hadSelection = savedSel && typeof savedSel === 'object';
  if (!hadSelection || !Object.prototype.hasOwnProperty.call(savedSel, 'modelId')) {
    if (!state.selectedModelId && state.models.length) state.selectedModelId = state.models[0].id;
  }
  if (!hadSelection || !Object.prototype.hasOwnProperty.call(savedSel, 'productId')) {
    if (!state.selectedProductId && state.products.length) state.selectedProductId = state.products[0].id;
  }
  if (!FORMAT_BY_ID[state.currentFormat]) state.currentFormat = 'ugc-selfie-bed';

  loadVideoSettingsAndJobs();

  log('Studio UGC + Pub prêt. ' + state.apiKeys.length + ' clé(s), ' + state.models.length + ' modèle(s), ' + state.products.length + ' produit(s), ' + state.videoJobs.length + ' vidéo(s).', 'ok');
}
