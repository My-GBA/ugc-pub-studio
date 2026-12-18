'use strict';

/* ============================================================
   Studio UGC + Pub — interface
   ============================================================ */

let overlayState = null;

/* ============================== OUTILS UI ============================== */
function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) {
    if (!btn.dataset.label) btn.dataset.label = btn.textContent;
    btn.textContent = label || 'Patience…';
    btn.disabled = true;
  } else {
    btn.disabled = false;
    if (btn.dataset.label) {
      btn.textContent = btn.dataset.label;
      delete btn.dataset.label;
    }
  }
}

function releaseStatus() {
  if (state.workersRunning || state.queue.length) {
    if (typeof refreshProgressUI === 'function') refreshProgressUI();
  } else {
    clearStatus();
  }
}

function updateKeysBadge() {
  const badge = $('keyBadge');
  if (badge) badge.textContent = state.apiKeys.length;
  updateKeyWarning();
}
function updateKeyWarning() {
  const el = $('keyWarning');
  if (el) el.classList.toggle('hidden', state.apiKeys.length > 0 || state.activeTab !== 'studio');
  updateVideoKeyWarning();
}

function frameSeq(task) {
  return '#' + String(task.seq || 0).padStart(3, '0');
}

function taskFileName(task) {
  return slugify((task.productName || 'produit') + '-' + (task.formatId || 'visuel') + '-' + (task.seq || '')) + extFromDataUrl(task.dataUrl || '');
}
function libraryFileName(item) {
  return slugify((item.productName || 'produit') + '-' + (item.formatId || 'visuel') + '-' + (item.seq || '')) + extFromDataUrl(item.dataUrl || '');
}

/* ============================== ONGLETS ============================== */
function switchTab(tab, opts) {
  if (!$('tab-' + tab)) return;
  state.activeTab = tab;
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + tab));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  updateKeyWarning();
  if (tab === 'studio') {
    renderModelChips();
    renderProductChips();
    renderFormatCurrent();
    renderEmptyState();
    renderCopyPanel();
    refreshProgressUI();
  } else if (tab === 'video') {
    renderVideoPanel();
  } else if (tab === 'models') {
    renderModels();
  } else if (tab === 'products') {
    renderProducts();
  } else if (tab === 'packs') {
    renderPacks();
    renderPacksSelection();
  } else if (tab === 'library') {
    renderLibrary();
  } else if (tab === 'sell') {
    renderSell();
  }
  if (!opts || !opts.keepScroll) {
    try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch (e) {}
  }
}

/* ============================== CHIPS ============================== */
function renderModelChips() {
  const containers = document.querySelectorAll('.model-chips');
  if (!containers.length) return;
  const parts = [];
  parts.push('<button class="chip none ' + (!state.selectedModelId ? 'selected' : '') + '" data-action="select-model" data-id="">Aucun</button>');
  state.models.forEach(m => {
    const sel = m.id === state.selectedModelId;
    parts.push('<button class="chip ' + (sel ? 'selected' : '') + '" data-action="select-model" data-id="' + esc(m.id) + '" title="' + esc(m.name) + '">' +
      '<span class="chip-thumb">' + (m.thumb ? '<img src="' + esc(m.thumb) + '" alt="">' : '👤') + '</span>' +
      '<span>' + esc(m.name) + '</span>' +
      (sel ? '<span class="chip-state">ok</span>' : '') +
      '</button>');
  });
  parts.push('<button class="chip add" data-action="go-models">＋ ' + (state.models.length ? 'Gérer' : 'Créer un modèle') + '</button>');
  const html = parts.join('');
  containers.forEach(el => { el.innerHTML = html; });
}
function renderProductChips() {
  const containers = document.querySelectorAll('.product-chips');
  if (!containers.length) return;
  const parts = [];
  parts.push('<button class="chip none ' + (!state.selectedProductId ? 'selected' : '') + '" data-action="select-product" data-id="">Aucun</button>');
  state.products.forEach(p => {
    const sel = p.id === state.selectedProductId;
    parts.push('<button class="chip ' + (sel ? 'selected' : '') + '" data-action="select-product" data-id="' + esc(p.id) + '" title="' + esc(p.name) + '">' +
      '<span class="chip-thumb">' + (p.thumb ? '<img src="' + esc(p.thumb) + '" alt="">' : '📦') + '</span>' +
      '<span>' + esc(p.name) + '</span>' +
      (sel ? '<span class="chip-state">ok</span>' : '') +
      '</button>');
  });
  parts.push('<button class="chip add" data-action="go-products">＋ ' + (state.products.length ? 'Gérer' : 'Créer un produit') + '</button>');
  const html = parts.join('');
  containers.forEach(el => { el.innerHTML = html; });
}

/* ============================== STUDIO ============================== */
function renderFormatCurrent() {
  const box = $('formatBox');
  if (!box) return;
  const f = FORMAT_BY_ID[state.currentFormat] || FORMATS[0];
  box.innerHTML = '<span class="fmt-icon">' + f.icon + '</span>' +
    '<div><h3>' + esc(f.name) + '</h3><p>' + esc(f.desc) + '</p>' +
    '<span class="fmt-badge">' + esc(f.ratio) + '</span>' +
    '<span class="fmt-badge">' + (f.group === 'ugc' ? 'UGC' : 'Pub') + '</span>' +
    (f.usesModel ? '<span class="fmt-badge">modèle requis</span>' : '') +
    '</div>';
  const caution = $('formatCaution');
  if (caution) {
    if (f.caution) { caution.textContent = '⚠️ ' + f.caution; caution.classList.remove('hidden'); }
    else { caution.textContent = ''; caution.classList.add('hidden'); }
  }
  updateGenerateLabel();
}
function updateGenerateLabel() {
  const countEl = $('countInput');
  const n = clamp(countEl ? countEl.value : state.currentCount, 1, 20);
  const btn = $('generateBtn');
  if (btn) btn.textContent = 'Générer ' + n + ' photo' + (n > 1 ? 's' : '');
  const qEl = $('qualitySelect');
  const q = qEl ? qEl.value : state.currentQuality;
  const unit = q === '1K' ? 0.010 : 0.018;
  const cost = unit * n;
  const hint = $('costHint');
  if (hint) {
    hint.textContent = 'Coût API indicatif : ' + cost.toFixed(2).replace('.', ',') + ' $ pour ' + n + ' image' + (n > 1 ? 's' : '') +
      ' en ' + q + '. Tarif public Agnes ; vérifie ton compte, l’essai en cours peut être gratuit.';
  }
}
function renderEmptyState() {
  const box = $('emptyState');
  if (!box) return;
  if (state.tasks.length > 0) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  const hasKeys = state.apiKeys.length > 0;
  const model = getSelectedModel();
  const product = getSelectedProduct();
  const format = FORMAT_BY_ID[state.currentFormat] || FORMATS[0];
  const hasModel = !!model;
  const hasProduct = !!product;
  const ready = hasKeys && hasProduct && (!format.usesModel || hasModel);
  const steps = [
    { done: hasKeys, title: 'Clé API Agnes', text: 'Elle permet de générer les photos et d’analyser les images.', action: 'open-keys', label: hasKeys ? 'Modifier' : 'Ajouter' },
    { done: hasModel, title: 'Modèle', text: 'Un visage verrouillé pour toutes tes photos.', action: 'go-models', label: state.models.length ? 'Choisir' : 'Créer' },
    { done: hasProduct, title: 'Produit', text: 'La photo produit sert de référence pour l’emballage et l’étiquette.', action: 'go-products', label: state.products.length ? 'Choisir' : 'Ajouter' },
    { done: true, title: 'Format', text: 'Format actuel : ' + format.name + '.', action: 'open-format-picker', label: 'Changer' }
  ];
  box.innerHTML = '<div class="empty-title">' + (ready ? 'Tout est prêt pour ta première photo.' : 'Ta première pub commence ici.') + '</div>' +
    '<p class="empty-sub">' + (ready ? 'Règle le nombre de photos, le format et la qualité à gauche, puis clique « Générer ».' : 'Quelques réglages, et le studio te fabrique des photos prêtes à poster.') + '</p>' +
    '<div class="empty-steps">' + steps.map((s, i) =>
      '<div class="empty-step ' + (s.done ? 'done' : '') + '">' +
      '<span class="step-dot">' + (s.done ? '✓' : (i + 1)) + '</span>' +
      '<div><b>' + esc(s.title) + '</b><p>' + esc(s.text) + '</p>' +
      '<button class="btn-stage" data-action="' + s.action + '">' + esc(s.label) + '</button></div>' +
      '</div>').join('') +
    '</div>';
}
function renderPacksSelection() {
  const el = $('packsSelection');
  if (!el) return;
  const model = getSelectedModel();
  const product = getSelectedProduct();
  el.textContent = 'Modèle : ' + (model ? model.name : 'aucun') +
    ' · Produit : ' + (product ? product.name : 'aucun') +
    ' · Qualité : ' + state.currentQuality;
}

/* ============================== MODÈLES & PRODUITS ============================== */
function renderModels() {
  const count = $('modelsCount');
  if (count) count.textContent = state.models.length;
  const grid = $('modelsGrid');
  if (!grid) return;
  if (!state.models.length) {
    grid.innerHTML = '<div class="empty-note" style="grid-column:1/-1">Aucun modèle pour l’instant. Crée-en un depuis une photo ou une description : il sera réutilisé sur toutes tes photos.</div>';
    return;
  }
  grid.innerHTML = state.models.map(m => {
    const d = m.dna || {};
    const selected = m.id === state.selectedModelId;
    const identity = [d.face_dna, d.hair_dna, d.body_dna].filter(Boolean).join('\n\n');
    return '<article class="asset-card ' + (selected ? 'selected' : '') + '">' +
      '<div class="asset-thumb">' + (m.thumb ? '<img src="' + esc(m.thumb) + '" alt="">' : '<div class="noimg">👤</div>') + '</div>' +
      '<div class="asset-body">' +
      '<h3 class="asset-name">' + esc(m.name) + '</h3>' +
      '<div class="asset-meta">' + esc(d.sex === 'male' ? 'homme' : 'femme') + ' · ' + esc(d.age_range || 'âge non précisé') + (m.source === 'description' ? ' · généré' : '') + '</div>' +
      (d.bio ? '<div class="asset-meta">' + esc(d.bio) + '</div>' : '') +
      '<details class="asset-details"><summary>Identité verrouillée</summary><p>' + esc(identity) + '</p></details>' +
      '<div class="asset-actions">' +
      '<button class="btn ' + (selected ? 'btn-ghost' : 'btn-dark') + ' btn-sm" data-action="use-model" data-id="' + esc(m.id) + '">' + (selected ? 'Sélectionné' : 'Utiliser') + '</button>' +
      '<button class="btn btn-ghost btn-sm danger" data-action="delete-model" data-id="' + esc(m.id) + '">Supprimer</button>' +
      '</div></div></article>';
  }).join('');
}
function renderProducts() {
  const count = $('productsCount');
  if (count) count.textContent = state.products.length;
  const grid = $('productsGrid');
  if (!grid) return;
  if (!state.products.length) {
    grid.innerHTML = '<div class="empty-note" style="grid-column:1/-1">Aucun produit pour l’instant. Ajoute une photo produit nette (recommandé) ou décris-le simplement.</div>';
    return;
  }
  grid.innerHTML = state.products.map(p => {
    const d = p.dna || {};
    const selected = p.id === state.selectedProductId;
    const dnaText = [
      d.product_type ? 'Type : ' + d.product_type : '',
      d.label_text ? 'Texte sur l’étiquette : ' + d.label_text : '',
      d.packaging_dna || '',
      d.colors ? 'Couleurs : ' + d.colors : '',
      d.avoid ? 'À ne pas changer : ' + d.avoid : ''
    ].filter(Boolean).join('\n\n');
    return '<article class="asset-card ' + (selected ? 'selected' : '') + '">' +
      '<div class="asset-thumb">' + (p.thumb ? '<img src="' + esc(p.thumb) + '" alt="">' : '<div class="noimg">📦</div>') + '</div>' +
      '<div class="asset-body">' +
      '<h3 class="asset-name">' + esc(p.name) + '</h3>' +
      '<div class="asset-meta">' + [p.brand, p.offer].filter(Boolean).map(esc).join(' · ') + '</div>' +
      '<details class="asset-details"><summary>Fiche produit</summary><p>' + esc(dnaText) + '</p></details>' +
      '<div class="asset-actions">' +
      '<button class="btn ' + (selected ? 'btn-ghost' : 'btn-dark') + ' btn-sm" data-action="use-product" data-id="' + esc(p.id) + '">' + (selected ? 'Sélectionné' : 'Utiliser') + '</button>' +
      '<button class="btn btn-ghost btn-sm danger" data-action="delete-product" data-id="' + esc(p.id) + '">Supprimer</button>' +
      '</div></div></article>';
  }).join('');
}
function selectModel(id) {
  const next = id && state.models.some(m => m.id === id) ? id : null;
  const changed = next !== state.selectedModelId;
  state.selectedModelId = next;
  saveSelectionLS();
  if (changed) invalidateVideoStill();
  renderModelChips();
  renderModels();
  renderEmptyState();
  renderPacksSelection();
}
function selectProduct(id) {
  const next = id && state.products.some(p => p.id === id) ? id : null;
  const changed = next !== state.selectedProductId;
  state.selectedProductId = next;
  saveSelectionLS();
  if (changed) invalidateVideoStill();
  renderProductChips();
  renderProducts();
  renderEmptyState();
  renderPacksSelection();
}

/* ============================== FORMULAIRES MODÈLE / PRODUIT ============================== */
function updateCreateModelLabel() {
  const btn = $('createModelBtn');
  if (!btn || btn.disabled) return;
  btn.textContent = state.modelMode === 'photo' ? 'Analyser la photo et créer' : 'Créer le modèle';
}
function setModelMode(mode) {
  state.modelMode = mode === 'desc' ? 'desc' : 'photo';
  document.querySelectorAll('.seg-btn[data-action="model-mode"]').forEach(b => {
    b.classList.toggle('active', b.dataset.mode === state.modelMode);
  });
  const photoPanel = $('modelPhotoPanel');
  const descPanel = $('modelDescPanel');
  if (photoPanel) photoPanel.classList.toggle('hidden', state.modelMode !== 'photo');
  if (descPanel) descPanel.classList.toggle('hidden', state.modelMode !== 'desc');
  updateCreateModelLabel();
}
function resetModelForm() {
  const nameEl = $('modelName');
  const descEl = $('modelDesc');
  if (nameEl) nameEl.value = '';
  if (descEl) descEl.value = '';
  state.modelPhoto = null;
  const input = $('modelPhotoInput');
  if (input) input.value = '';
  const preview = $('modelPhotoPreview');
  if (preview) preview.classList.add('hidden');
  const img = $('modelPhotoPreviewImg');
  if (img) img.removeAttribute('src');
  updateCreateModelLabel();
}
function resetProductForm() {
  ['productName', 'productBrand', 'productOffer', 'productAudience', 'productDetails'].forEach(id => {
    const el = $(id);
    if (el) el.value = '';
  });
  const tone = $('productTone');
  if (tone) tone.value = 'naturel';
  state.productPhoto = null;
  const input = $('productPhotoInput');
  if (input) input.value = '';
  const preview = $('productPhotoPreview');
  if (preview) preview.classList.add('hidden');
  const img = $('productPhotoPreviewImg');
  if (img) img.removeAttribute('src');
}
function readProductFields() {
  return {
    name: ($('productName') ? $('productName').value : '').trim(),
    brand: ($('productBrand') ? $('productBrand').value : '').trim(),
    offer: ($('productOffer') ? $('productOffer').value : '').trim(),
    audience: ($('productAudience') ? $('productAudience').value : '').trim(),
    tone: ($('productTone') ? $('productTone').value : 'naturel'),
    details: ($('productDetails') ? $('productDetails').value : '').trim()
  };
}

async function onModelFile(e) {
  const f = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!f) return;
  if (!f.type || !f.type.startsWith('image/')) { toast('Fichier non image.', 'error'); return; }
  if (f.size > 30 * 1024 * 1024) { toast('Image trop lourde (30 Mo max).', 'error'); return; }
  try {
    const dataUrl = await fileToDataURL(f);
    const compressed = await compressImage(dataUrl, 1024, 0.86);
    state.modelPhoto = compressed;
    const img = $('modelPhotoPreviewImg');
    if (img) img.src = compressed;
    const preview = $('modelPhotoPreview');
    if (preview) preview.classList.remove('hidden');
    setFormStatus('modelFormStatus', 'Photo prête. Clique « Analyser la photo et créer ».', '');
  } catch (err) {
    toast('Chargement impossible.', 'error');
  }
}
async function onProductFile(e) {
  const f = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!f) return;
  if (!f.type || !f.type.startsWith('image/')) { toast('Fichier non image.', 'error'); return; }
  if (f.size > 30 * 1024 * 1024) { toast('Image trop lourde (30 Mo max).', 'error'); return; }
  try {
    const dataUrl = await fileToDataURL(f);
    const compressed = await compressImage(dataUrl, 1024, 0.86);
    state.productPhoto = compressed;
    const img = $('productPhotoPreviewImg');
    if (img) img.src = compressed;
    const preview = $('productPhotoPreview');
    if (preview) preview.classList.remove('hidden');
    setFormStatus('productFormStatus', 'Photo prête. Clique « Analyser la photo et enregistrer ».', '');
    const btn = $('createProductBtn');
    if (btn && !btn.disabled) btn.textContent = 'Analyser la photo et enregistrer';
  } catch (err) {
    toast('Chargement impossible.', 'error');
  }
}

async function onCreateModel() {
  const name = (($('modelName') && $('modelName').value) || '').trim() || ('Modèle ' + (state.models.length + 1));
  if (!state.apiKeys.length) { toast('Ajoute une clé API Agnes pour créer un modèle.', 'error'); openKeysModal(); return; }
  if (state.modelMode === 'photo' && !state.modelPhoto) { toast('Choisis d’abord une photo.', 'error'); return; }
  if (state.modelMode === 'desc' && !(($('modelDesc') && $('modelDesc').value) || '').trim()) { toast('Décris le modèle.', 'error'); return; }
  const btn = $('createModelBtn');
  setBusy(btn, true, state.modelMode === 'photo' ? 'Analyse…' : 'Création…');
  setFormStatus('modelFormStatus', state.modelMode === 'photo' ? 'Analyse du visage en cours…' : 'L’IA écrit l’identité, puis génère le portrait de référence…', '');
  setStatus('Création du modèle…', state.modelMode === 'photo' ? 'Analyse du visage' : 'Identité + portrait de référence');
  try {
    let model;
    if (state.modelMode === 'photo') model = await makeModelFromPhoto(name, state.modelPhoto);
    else model = await makeModelFromDescription(name, ($('modelDesc').value || '').trim());
    await dbPut('models', model);
    state.models.unshift(model);
    state.selectedModelId = model.id;
    saveSelectionLS();
    invalidateVideoStill();
    resetModelForm();
    renderModels();
    renderModelChips();
    renderEmptyState();
    renderPacksSelection();
    if (model.warning) {
      setFormStatus('modelFormStatus', 'Modèle créé et sélectionné. ' + model.warning, 'ok');
      toast('Modèle créé (portrait de référence manquant)', 'warn', 4000);
    } else {
      setFormStatus('modelFormStatus', 'Modèle créé et sélectionné. Il est prêt pour les photos du Studio.', 'ok');
      toast('Modèle créé et sélectionné', 'success');
    }
  } catch (err) {
    log('Création modèle : ' + (err && err.message ? err.message : 'erreur'), 'err');
    setFormStatus('modelFormStatus', 'Erreur : ' + (err && err.message ? err.message : 'inconnue'), 'error');
    toast('Création du modèle impossible', 'error');
  } finally {
    setBusy(btn, false);
    updateCreateModelLabel();
    releaseStatus();
  }
}

async function onCreateProduct() {
  const fields = readProductFields();
  if (!fields.name) { toast('Donne un nom au produit.', 'error'); return; }
  if (state.productPhoto && !state.apiKeys.length) { toast('Ajoute une clé API pour analyser la photo produit.', 'error'); openKeysModal(); return; }
  const btn = $('createProductBtn');
  setBusy(btn, true, state.productPhoto ? 'Analyse…' : 'Création…');
  setFormStatus('productFormStatus', state.productPhoto ? 'Analyse de la photo produit…' : 'Création de la fiche produit…', '');
  setStatus('Création de la fiche produit…', state.productPhoto ? 'Analyse de l’emballage et de l’étiquette' : 'Rédaction de la fiche produit');
  try {
    const product = await makeProduct(fields, state.productPhoto);
    await dbPut('products', product);
    state.products.unshift(product);
    state.selectedProductId = product.id;
    saveSelectionLS();
    invalidateVideoStill();
    resetProductForm();
    renderProducts();
    renderProductChips();
    renderEmptyState();
    renderPacksSelection();
    if (product.warning) {
      setFormStatus('productFormStatus', 'Produit enregistré et sélectionné. ' + product.warning, 'ok');
      toast('Produit enregistré (fiche simplifiée)', 'warn', 4000);
    } else {
      setFormStatus('productFormStatus', 'Produit enregistré et sélectionné.', 'ok');
      toast('Produit enregistré et sélectionné', 'success');
    }
  } catch (err) {
    log('Création produit : ' + (err && err.message ? err.message : 'erreur'), 'err');
    setFormStatus('productFormStatus', 'Erreur : ' + (err && err.message ? err.message : 'inconnue'), 'error');
    toast('Enregistrement du produit impossible', 'error');
  } finally {
    setBusy(btn, false);
    if (!state.productPhoto) $('createProductBtn').textContent = 'Enregistrer le produit';
    releaseStatus();
  }
}

/* ============================== MODALES ============================== */
function showModal(title, bodyHtml, opts) {
  opts = opts || {};
  const root = $('modalRoot');
  if (!root) return;
  root.innerHTML = '<div class="modal-backdrop"><div class="modal ' + (opts.modalClass || '') + '" role="dialog" aria-modal="true">' +
    '<div class="modal-head"><h2>' + esc(title) + '</h2><button class="modal-close" data-action="close-modal" aria-label="Fermer">×</button></div>' +
    '<div class="modal-body">' + bodyHtml + '</div></div></div>';
  root.classList.add('open');
}
function closeModal() {
  const root = $('modalRoot');
  if (!root) return;
  root.classList.remove('open');
  root.innerHTML = '';
  overlayState = null;
}

function openKeysModal() {
  const body = '<p class="hint">Colle une ou plusieurs clés API Agnes AI, une par ligne. Le studio les valide puis les utilise en rotation.</p>' +
    '<label class="field"><span>Clés API</span><textarea id="keysInput" class="key-textarea" spellcheck="false" autocomplete="off" placeholder="sk-...">' + esc(state.apiKeys.join('\n')) + '</textarea></label>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
    '<button class="btn btn-primary btn-sm" data-action="keys-validate">Valider et enregistrer</button>' +
    '<button class="btn btn-ghost btn-sm danger" data-action="keys-clear">Effacer les clés</button>' +
    '</div><div class="form-status" id="keysStatus"></div>' +
    '<ul class="modal-list"><li>Une clé se récupère sur agnes-ai.com, dans l’espace développeur.</li>' +
    '<li>La clé reste dans ce navigateur : elle n’est envoyée qu’à l’API Agnes.</li>' +
    '<li>Plusieurs clés = plus de générations en parallèle.</li></ul>';
  showModal('Clés API Agnes', body);
  const ta = $('keysInput');
  if (ta) setTimeout(() => { try { ta.focus(); } catch (e) {} }, 50);
}
async function validateKeysFromInput() {
  const input = $('keysInput');
  if (!input) return;
  const raw = input.value.split('\n').map(s => s.trim()).filter(Boolean);
  if (!raw.length) { setFormStatus('keysStatus', 'Aucune clé saisie.', 'error'); return; }
  const btn = document.querySelector('[data-action="keys-validate"]');
  if (btn) { btn.disabled = true; btn.textContent = 'Validation…'; }
  setFormStatus('keysStatus', 'Validation de ' + raw.length + ' clé(s)…', '');
  const valid = [];
  const bad = [];
  for (const k of raw) {
    if (!isValidKeyFormat(k)) { bad.push(k); continue; }
    const ping = await quickPing(k);
    if (ping === false) { bad.push(k); continue; }
    if (!valid.includes(k)) valid.push(k);
  }
  state.apiKeys = valid;
  writeLS(LS.keys, valid);
  updateKeysBadge();
  if (btn) { btn.disabled = false; btn.textContent = 'Valider et enregistrer'; }
  if (valid.length) {
    input.value = valid.join('\n');
    setFormStatus('keysStatus', valid.length + ' clé(s) valide(s) enregistrée(s)' + (bad.length ? ' · ' + bad.length + ' refusée(s) ou invalide(s)' : '') + '.', 'ok');
    toast(valid.length + ' clé(s) prête(s)', 'success');
  } else {
    setFormStatus('keysStatus', 'Aucune clé valide.' + (bad.length ? ' Vérifie le format (sk-…) et la clé.' : ''), 'error');
    toast('Aucune clé valide.', 'error');
  }
  renderEmptyState();
  if (typeof startVideoWorker === 'function') startVideoWorker();
  refreshVideoActionButtons();
}
function openSettingsModal() {
  const imageOptions = [
    { v: 'agnes-image-2.5-flash', l: 'Agnes Image 2.5 Flash — recommandé' },
    { v: 'agnes-image-2.1-flash', l: 'Agnes Image 2.1 Flash — ancien modèle' }
  ].map(o => '<option value="' + o.v + '"' + (state.settings.imageModel === o.v ? ' selected' : '') + '>' + o.l + '</option>').join('');
  const paceOptions = [
    { v: '3500', l: 'Rapide — environ 17 requêtes/min par clé' },
    { v: '5000', l: 'Normal — environ 12 requêtes/min par clé' },
    { v: '6500', l: 'Prudent — environ 9 requêtes/min par clé' }
  ].map(o => '<option value="' + o.v + '"' + (String(state.settings.minIntervalMs) === o.v ? ' selected' : '') + '>' + o.l + '</option>').join('');
  const body = '<label class="field"><span>Modèle image</span><select id="setImageModel">' + imageOptions + '</select></label>' +
    '<label class="field"><span>Rythme des requêtes</span><select id="setPacing">' + paceOptions + '</select></label>' +
    '<label class="check" style="margin-bottom:12px"><input type="checkbox" id="setShowPrompts"' + (state.settings.showPrompts ? ' checked' : '') + '> Afficher le prompt complet sous chaque image</label>' +
    '<button class="btn btn-primary btn-sm" data-action="settings-save">Enregistrer</button>' +
    '<div class="legal-note">Tarifs publics indicatifs Agnes : environ 0,01 $ par image 1K et 0,018 $ par image 2K. Vérifie ton compte et l’essai en cours. Le texte utilise le modèle Agnes 3.0 Flash.</div>';
  showModal('Réglages', body);
}
function openLogModal() {
  const lines = state.logs.slice(-300).map(l => l.t + '  ' + l.msg).join('\n') || 'Aucun événement.';
  const body = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px"><button class="btn btn-ghost btn-sm" data-action="copy-logs">Copier le journal</button></div>' +
    '<div class="log-list">' + esc(lines) + '</div>';
  showModal('Journal technique', body);
}
function openFormatPicker() {
  state.pickerTarget = 'image';
  const current = FORMAT_BY_ID[state.currentFormat] || FORMATS[0];
  state.pickerGroup = current.group;
  showFormatPicker();
}
function openVideoFormatPicker() {
  state.pickerTarget = 'video';
  const current = getVideoFormat();
  state.pickerGroup = current.group;
  showFormatPicker();
}
function showFormatPicker() {
  const isVideo = state.pickerTarget === 'video';
  const selectedId = isVideo ? state.videoFormatId : state.currentFormat;
  const list = FORMATS.filter(f => f.group === state.pickerGroup);
  const options = list.map(f => {
    const sel = f.id === selectedId;
    return '<button class="format-option ' + (sel ? 'selected' : '') + '" data-action="pick-format" data-id="' + esc(f.id) + '">' +
      '<span class="fo-icon">' + f.icon + '</span>' +
      '<h3>' + esc(f.name) + '</h3>' +
      '<p>' + esc(f.desc) + '</p>' +
      '<div class="fo-tags"><span class="fo-tag">' + esc(f.ratio) + '</span>' +
      (f.usesModel ? '<span class="fo-tag">modèle</span>' : '') +
      '<span class="fo-tag">' + (f.group === 'ugc' ? 'UGC' : 'Pub') + '</span></div>' +
      (f.caution ? '<p class="fo-caution">' + esc(f.caution) + '</p>' : '') +
      '</button>';
  }).join('');
  const body = (isVideo ? '<p class="hint" style="margin-bottom:12px">Ce style sert à créer l’image de départ de la vidéo. L’image sera ensuite animée.</p>' : '') +
    '<div class="picker-groups">' +
    '<button class="picker-group-btn ' + (state.pickerGroup === 'ugc' ? 'active' : '') + '" data-action="picker-group" data-group="ugc">UGC</button>' +
    '<button class="picker-group-btn ' + (state.pickerGroup === 'ad' ? 'active' : '') + '" data-action="picker-group" data-group="ad">Publicité</button>' +
    '</div><div class="format-options">' + options + '</div>';
  showModal(isVideo ? 'Choisir un style de vidéo' : 'Choisir un format', body, { modalClass: 'wide' });
}

/* ============================== RÉSULTATS ============================== */
function taskCardHtml(task) {
  let media = '';
  const ratio = ratioCss(task.ratio);
  if (task.status === 'done' && task.dataUrl) {
    media = '<div class="frame-media" data-action="open-shot" data-uid="' + esc(task.uid) + '" style="cursor:zoom-in">' +
      '<img src="' + esc(task.dataUrl) + '" alt="' + esc(task.formatName) + '" loading="lazy">' +
      '<span class="frame-num">' + frameSeq(task) + '</span></div>';
  } else if (task.status === 'loading') {
    media = '<div class="frame-media loading" style="aspect-ratio:' + ratio + '"><span class="frame-num">' + frameSeq(task) + '</span><span>Génération…</span></div>';
  } else if (task.status === 'pending') {
    media = '<div class="frame-media loading" style="aspect-ratio:' + ratio + '"><span class="frame-num">' + frameSeq(task) + '</span><span>En attente…</span></div>';
  } else {
    media = '<div class="frame-media error" style="aspect-ratio:' + ratio + '"><span class="frame-num">' + frameSeq(task) + '</span><span>' + (task.status === 'canceled' ? 'Arrêté' : 'Échec') + '</span>' +
      (task.error ? '<span>' + esc(task.error) + '</span>' : '') + '</div>';
  }
  let actions = '';
  if (task.status === 'done' && task.dataUrl) {
    actions = '<div class="frame-actions">' +
      '<button class="frame-btn ' + (task.saved ? 'star-active' : '') + '" data-action="save-shot" data-uid="' + esc(task.uid) + '">' + (task.saved ? '★ Sauvegardé' : '☆ Sauver') + '</button>' +
      '<button class="frame-btn" data-action="download-shot" data-uid="' + esc(task.uid) + '">Télécharger</button>' +
      '<button class="frame-btn" data-action="open-overlay" data-uid="' + esc(task.uid) + '">Habiller</button>' +
      '<button class="frame-btn" data-action="copy-prompt" data-uid="' + esc(task.uid) + '">Prompt</button>' +
      '</div>';
  }
  const meta = [task.modelName || 'sans modèle', task.productName || 'sans produit', task.ratio, task.quality].filter(Boolean).join(' · ');
  const promptDetails = '<details class="frame-prompt"><summary>Prompt</summary><pre>' + esc(task.prompt || '') + '</pre></details>';
  return '<article class="frame" data-uid="' + esc(task.uid) + '">' + media +
    '<div class="frame-body">' +
    '<div class="frame-title">' + (task.formatIcon || '') + ' ' + esc(task.formatName) + '</div>' +
    '<div class="frame-meta">' + esc(meta) + '</div>' +
    (task.status === 'error' && task.error ? '<div class="frame-meta" style="color:#ff9d8c">' + esc(task.error) + '</div>' : '') +
    actions + promptDetails +
    '</div></article>';
}
function uiAddTasks(tasks) {
  if (!tasks || !tasks.length) return;
  const empty = $('emptyState');
  if (empty) empty.classList.add('hidden');
  const grid = $('resultsGrid');
  if (!grid) return;
  const frag = document.createDocumentFragment();
  tasks.forEach(task => {
    const wrap = document.createElement('div');
    wrap.innerHTML = taskCardHtml(task);
    if (wrap.firstElementChild) frag.appendChild(wrap.firstElementChild);
  });
  grid.appendChild(frag);
}
function updateTaskCard(task) {
  const el = document.querySelector('.frame[data-uid="' + task.uid + '"]');
  if (!el) {
    const grid = $('resultsGrid');
    if (grid) {
      const wrap = document.createElement('div');
      wrap.innerHTML = taskCardHtml(task);
      if (wrap.firstElementChild) grid.appendChild(wrap.firstElementChild);
    }
    return;
  }
  const wrap = document.createElement('div');
  wrap.innerHTML = taskCardHtml(task);
  if (wrap.firstElementChild) el.replaceWith(wrap.firstElementChild);
}
function refreshProgressUI() {
  const tasks = state.tasks;
  const done = tasks.filter(t => t.status === 'done').length;
  const errors = tasks.filter(t => t.status === 'error').length;
  const loading = tasks.filter(t => t.status === 'loading').length;
  const pending = state.queue.length;
  const active = pending > 0 || loading > 0;
  const count = $('stageCount');
  if (count) {
    count.textContent = !tasks.length ? 'Aucun visuel pour l’instant' :
      done + ' visuel' + (done > 1 ? 's' : '') + ' prêt' + (done > 1 ? 's' : '') +
      (errors ? ' · ' + errors + ' échec' + (errors > 1 ? 's' : '') : '') +
      (active ? ' · ' + loading + ' en cours · ' + pending + ' en attente' : '');
  }
  const show = (id, on) => { const el = $(id); if (el) el.classList.toggle('hidden', !on); };
  show('zipBtn', done > 0);
  show('saveAllBtn', done > 0);
  show('clearResultsBtn', tasks.length > 0);
  show('stopBtn', active);
  const empty = $('emptyState');
  if (empty) {
    if (!tasks.length) renderEmptyState();
    else empty.classList.add('hidden');
  }
  if (active) {
    state._progressShown = true;
    setStatus('Génération en cours — ' + done + ' / ' + tasks.length, loading + ' en cours · ' + pending + ' en attente · ' + state.apiKeys.length + ' clé(s)');
  } else if (state._progressShown) {
    state._progressShown = false;
    clearStatus();
  }
}
function findTask(uid) {
  return state.tasks.find(t => t.uid === uid) || null;
}
function findLibraryItem(id) {
  return state.library.find(x => x.id === id) || null;
}
function showLightboxTask(task) {
  if (!task || task.status !== 'done' || !task.dataUrl) return;
  const actions = '<button class="btn-stage" data-action="download-shot" data-uid="' + esc(task.uid) + '">Télécharger</button>' +
    (!task.saved ? '<button class="btn-stage" data-action="save-shot" data-uid="' + esc(task.uid) + '">Sauver</button>' : '') +
    '<button class="btn-stage" data-action="open-overlay" data-uid="' + esc(task.uid) + '">Habiller (texte)</button>' +
    '<button class="btn-stage" data-action="copy-prompt" data-uid="' + esc(task.uid) + '">Copier le prompt</button>';
  const body = '<div class="lightbox-img-wrap"><img src="' + esc(task.dataUrl) + '" alt="' + esc(task.formatName) + '"></div><div class="lightbox-actions">' + actions + '</div>';
  showModal(task.formatName || 'Visuel', body, { modalClass: 'lightbox' });
}
function showLightboxLibrary(item) {
  if (!item) return;
  const actions = '<button class="btn-stage" data-action="download-library-item" data-id="' + esc(item.id) + '">Télécharger</button>' +
    '<button class="btn-stage" data-action="open-overlay-lib" data-id="' + esc(item.id) + '">Habiller (texte)</button>' +
    '<button class="btn-stage" data-action="delete-library" data-id="' + esc(item.id) + '">Supprimer</button>';
  const body = '<div class="lightbox-img-wrap"><img src="' + esc(item.dataUrl) + '" alt="' + esc(item.formatName || 'Visuel') + '"></div><div class="lightbox-actions">' + actions + '</div>';
  showModal(item.formatName || 'Livrable', body, { modalClass: 'lightbox' });
}

/* ============================== PUB & TEXTES ============================== */
function renderCopyPanel() {
  const body = $('copyBody');
  if (!body) return;
  const btn = $('copyPanelBtn');
  if (state.copyLoading) {
    if (btn) { btn.disabled = true; btn.textContent = 'Écriture…'; }
    body.innerHTML = '<p class="copy-empty">L’IA rédige les accroches, légendes, titre, CTA et hashtags…</p>';
    return;
  }
  if (btn) { btn.disabled = false; btn.textContent = state.copy ? 'Réécrire les textes' : 'Écrire les textes'; }
  if (!state.copy) {
    body.innerHTML = '<p class="copy-empty">Sélectionne un produit, puis clique « Écrire les textes » pour recevoir 3 accroches, 2 légendes, un titre, un CTA et des hashtags prêts à poster.</p>';
    return;
  }
  const c = state.copy;
  const meta = state.copyMeta || {};
  const block = (label, what, text, full) => !text ? '' :
    '<div class="copy-block ' + (full ? 'full' : '') + '"><div class="copy-label"><span>' + esc(label) + '</span><button class="mini-btn" data-action="copy-copy" data-what="' + what + '">Copier</button></div><div class="copy-text">' + esc(text) + '</div></div>';
  const hooks = (c.hooks || []).map((h, i) => (i + 1) + '. ' + h).join('\n');
  const legends = (c.legends || []).join('\n\n---\n\n');
  let hc = '';
  if (c.headline) hc += 'Titre : ' + c.headline + '\n';
  if (c.cta) hc += 'CTA : ' + c.cta;
  const angles = (c.angles || []).map((a, i) => (i + 1) + '. ' + a).join('\n');
  body.innerHTML = '<p class="hint">Textes pour ' + esc(meta.brand || 'ta marque') +
    (meta.productName ? ' — ' + esc(meta.productName) : '') +
    (meta.platform ? ' · ' + esc(meta.platform) : '') +
    '. À adapter avant publication. <button class="mini-btn" data-action="copy-copy" data-what="all" style="margin-left:6px">Tout copier</button></p>' +
    '<div class="copy-grid">' +
    block('Accroches', 'hooks', hooks) +
    block('Légendes', 'legends', legends) +
    block('Titre et CTA', 'headline', hc) +
    block('Hashtags', 'hashtags', (c.hashtags || []).join(' ')) +
    block('Angles de contenu', 'angles', angles, true) +
    '</div>';
}
function copySectionText(what) {
  const c = state.copy;
  if (!c) return '';
  if (what === 'all') return copyToPlainText(c, state.copyMeta);
  if (what === 'hooks') return (c.hooks || []).map((h, i) => (i + 1) + '. ' + h).join('\n');
  if (what === 'legends') return (c.legends || []).join('\n\n---\n\n');
  if (what === 'headline') {
    let t = '';
    if (c.headline) t += 'Titre : ' + c.headline + '\n';
    if (c.cta) t += 'CTA : ' + c.cta;
    return t;
  }
  if (what === 'hashtags') return (c.hashtags || []).join(' ');
  if (what === 'angles') return (c.angles || []).map((a, i) => (i + 1) + '. ' + a).join('\n');
  return '';
}
async function handleGenerateCopy() {
  if (state.copyLoading) return;
  if (!state.apiKeys.length) { toast('Ajoute une clé API Agnes.', 'error'); openKeysModal(); return; }
  if (!getSelectedProduct()) { toast('Choisis un produit pour écrire les textes.', 'error'); return; }
  state.copyLoading = true;
  renderCopyPanel();
  setStatus('Écriture des textes de pub…', 'Accroches, légendes, titre, CTA, hashtags');
  try {
    await generateCopyText();
    toast('Textes prêts', 'success');
  } catch (err) {
    log('Textes de pub : ' + (err && err.message ? err.message : 'erreur'), 'err');
    toast('Écriture impossible : ' + (err && err.message ? err.message : 'erreur'), 'error', 4200);
  } finally {
    state.copyLoading = false;
    renderCopyPanel();
    releaseStatus();
  }
}

/* ============================== VIDÉO — INTERFACE ============================== */
function updateVideoKeyWarning() {
  const el = $('videoKeyWarning');
  if (!el) return;
  el.classList.toggle('hidden', state.apiKeys.length > 0 || state.activeTab !== 'video');
}
function invalidateVideoStill() {
  state.videoStillSeq = (state.videoStillSeq || 0) + 1;
  if (!state.videoStill) return;
  state.videoStill = null;
  setFormStatus('videoStatus', '', '');
  if (state.activeTab === 'video') {
    renderVideoStill();
    refreshVideoActionButtons();
    updateVideoKeyWarning();
  }
}
function ensureVideoSelectOptions() {
  const motionSel = $('videoMotionSelect');
  if (motionSel && motionSel.options.length === 0) {
    motionSel.innerHTML = VIDEO_MOTIONS.map(m => '<option value="' + esc(m.id) + '">' + esc(m.name) + '</option>').join('');
  }
  const secSel = $('videoSecondsSelect');
  if (secSel && secSel.options.length === 0) {
    secSel.innerHTML = VIDEO_DURATIONS.map(s => '<option value="' + esc(s) + '">' + esc(s) + ' s</option>').join('');
  }
  const ratioSel = $('videoRatioSelect');
  if (ratioSel && ratioSel.options.length === 0) {
    const labels = {
      '9:16': '9:16 · Reels / TikTok / Story',
      '3:4': '3:4 · Post portrait',
      '1:1': '1:1 · Carré',
      '16:9': '16:9 · Paysage',
      '4:3': '4:3 · Paysage doux',
      '21:9': '21:9 · Bannière large'
    };
    ratioSel.innerHTML = VIDEO_RATIOS.map(r => '<option value="' + esc(r) + '">' + esc(labels[r] || r) + '</option>').join('');
  }
}
function applyVideoStateToControls() {
  ensureVideoSelectOptions();
  const set = (id, val) => { const el = $(id); if (el) el.value = val; };
  set('videoMotionSelect', state.videoMotion);
  set('videoSecondsSelect', String(state.videoSeconds));
  set('videoRatioSelect', state.videoRatio);
  const notes = $('videoNotes');
  if (notes && notes.value !== (state.videoNotes || '')) notes.value = state.videoNotes || '';
}
function renderVideoFormatBox() {
  const f = getVideoFormat();
  const box = $('videoFormatBox');
  if (box) {
    box.innerHTML = '<span class="fmt-icon">' + f.icon + '</span>' +
      '<div><h3>' + esc(f.name) + '</h3><p>' + esc(f.desc) + '</p>' +
      '<span class="fmt-badge">' + esc(f.ratio) + '</span>' +
      '<span class="fmt-badge">' + (f.group === 'ugc' ? 'UGC' : 'Pub') + '</span>' +
      (f.usesModel ? '<span class="fmt-badge">modèle requis</span>' : '') +
      '</div>';
  }
  const caution = $('videoFormatCaution');
  if (caution) {
    if (f.caution) { caution.textContent = '⚠️ ' + f.caution; caution.classList.remove('hidden'); }
    else { caution.textContent = ''; caution.classList.add('hidden'); }
  }
}
function updateVideoMotionHint() {
  const m = getVideoMotion();
  const el = $('videoMotionHint');
  if (el) el.textContent = m && m.desc ? m.desc : '';
}
function updateVideoCostHint() {
  const el = $('videoCostHint');
  if (!el) return;
  const s = Number(state.videoSeconds) || 5;
  const fmt = n => n.toFixed(2).replace('.', ',');
  el.textContent = 'Coût indicatif : image de départ ~' + fmt(0.010) + ' $ (1K) + vidéo ' + s +
    ' s ~' + fmt(0.025 * s) + ' $ (tarif public 720P). La vidéo Agnes Video 2.5 Flash est annoncée gratuite pour le moment : vérifie ton compte.';
}
function renderVideoStill() {
  const box = $('videoStillBox');
  const meta = $('videoStillMeta');
  if (!box) return;
  const still = state.videoStill;
  if (meta) {
    meta.textContent = still
      ? (still.formatName + ' · ' + still.ratio + (still.modelName ? ' · ' + still.modelName : '') + (still.productName ? ' · ' + still.productName : ''))
      : '';
  }
  if (!still) {
    box.innerHTML = '<div class="video-empty">Aucune image de départ pour l’instant.<br>Choisis un style, puis clique sur « Créer l’image de départ ».</div>';
    return;
  }
  box.innerHTML = '<figure class="video-still"><img src="' + esc(still.url) + '" alt="Image de départ de la vidéo">' +
    '<figcaption>Image de départ · ' + esc(still.formatName || '') + ' · ' + esc(still.ratio || '') + '</figcaption></figure>';
}
function videoJobCardHtml(job) {
  const format = FORMAT_BY_ID[job.formatId] || getVideoFormat();
  const icon = job.formatIcon || format.icon || '';
  const title = job.formatName || format.name || 'Vidéo';
  const meta = [job.productName, job.seconds ? String(job.seconds) + ' s' : '', job.ratio, job.motionName]
    .filter(Boolean).map(esc).join(' · ');
  let media = '';
  let actions = '';
  const active = ['queued', 'submitting', 'processing'].includes(job.status);
  if (job.status === 'completed' && job.url) {
    media = '<div class="video-card-media"><video controls playsinline preload="metadata"' +
      (job.stillUrl ? ' poster="' + esc(job.stillUrl) + '"' : '') +
      ' src="' + esc(job.url) + '"></video></div>';
    actions = '<div class="video-card-actions">' +
      '<button class="btn btn-dark btn-sm" data-action="download-video" data-id="' + esc(job.id) + '">Télécharger</button>' +
      '<button class="btn btn-ghost btn-sm" data-action="copy-video-prompt" data-id="' + esc(job.id) + '">Copier le prompt</button>' +
      '<button class="btn btn-ghost btn-sm danger" data-action="delete-video-job" data-id="' + esc(job.id) + '">Supprimer</button>' +
      '</div>';
  } else if (active) {
    const pct = Math.max(0, Math.min(100, Number(job.progress) || 0));
    const status = job.status === 'queued' ? 'En attente…'
      : job.status === 'submitting' ? 'Envoi de la tâche…'
      : 'Génération en cours… ' + Math.round(pct) + '%';
    media = '<div class="video-card-media video-card-loading" style="aspect-ratio:' + ratioCss(job.ratio) + '">' +
      '<div class="video-progress-box">' +
      '<div class="video-spinner"></div>' +
      '<div class="video-status-text">' + esc(status) + '</div>' +
      (job.status === 'processing' ? '<div class="video-progress"><div class="video-progress-bar" style="width:' + pct + '%"></div></div>' : '') +
      '</div></div>';
  } else {
    media = '<div class="video-card-media video-card-error" style="aspect-ratio:' + ratioCss(job.ratio) + '">' +
      '<div class="video-progress-box">' +
      '<div class="video-status-text">Échec</div>' +
      '<div class="video-error-text">' + esc(job.error || 'La génération a échoué.') + '</div>' +
      '</div></div>';
    actions = '<div class="video-card-actions">' +
      (job.stillUrl && job.prompt ? '<button class="btn btn-dark btn-sm" data-action="retry-video-job" data-id="' + esc(job.id) + '">Réessayer</button>' : '') +
      '<button class="btn btn-ghost btn-sm" data-action="copy-video-prompt" data-id="' + esc(job.id) + '">Copier le prompt</button>' +
      '<button class="btn btn-ghost btn-sm danger" data-action="delete-video-job" data-id="' + esc(job.id) + '">Supprimer</button>' +
      '</div>';
  }
  return '<article class="video-card" data-job-id="' + esc(job.id) + '">' + media +
    '<div class="video-card-body">' +
    '<h3 class="video-card-title">' + icon + ' ' + esc(title) + '</h3>' +
    '<div class="video-meta">' + meta + '</div>' +
    actions +
    '</div></article>';
}
function renderVideoJobsCount() {
  const el = $('videoJobsCount');
  if (!el) return;
  const active = state.videoJobs.filter(j => ['queued', 'submitting', 'processing'].includes(j.status)).length;
  const completed = state.videoJobs.filter(j => j.status === 'completed').length;
  const parts = [];
  if (active) parts.push(active + ' en cours');
  if (completed) parts.push(completed + ' prête' + (completed > 1 ? 's' : ''));
  el.textContent = parts.join(' · ') || (state.videoJobs.length ? 'aucune prête' : '');
}
function renderVideoJobs() {
  const el = $('videoJobs');
  if (!el) return;
  renderVideoJobsCount();
  if (!state.videoJobs.length) {
    el.innerHTML = '<div class="empty-note" style="grid-column:1/-1">Aucune vidéo pour l’instant. Crée une image de départ, puis clique sur « Animer en vidéo ».</div>';
    return;
  }
  const jobs = state.videoJobs.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  el.innerHTML = jobs.map(job => videoJobCardHtml(job)).join('');
}
function updateVideoJobCard(job) {
  const el = document.querySelector('.video-card[data-job-id="' + job.id + '"]');
  if (!el) { renderVideoJobs(); return; }
  const wrap = document.createElement('div');
  wrap.innerHTML = videoJobCardHtml(job);
  if (wrap.firstElementChild) el.replaceWith(wrap.firstElementChild);
  renderVideoJobsCount();
  refreshVideoActionButtons();
  if (!state.videoStillLoading) {
    if (job.status === 'completed') {
      setFormStatus('videoStatus', 'Vidéo prête. Télécharge-la ci-dessous ou relance-en une autre.', 'ok');
    } else if (job.status === 'failed') {
      setFormStatus('videoStatus', 'Vidéo échouée : ' + (job.error || 'erreur inconnue'), 'error');
    }
  }
}
function refreshVideoActionButtons() {
  const stillBtn = $('videoStillBtn');
  const animateBtn = $('videoAnimateBtn');
  if (stillBtn) {
    stillBtn.disabled = !!state.videoStillLoading;
    stillBtn.textContent = state.videoStillLoading ? 'Création de l’image…'
      : (state.videoStill ? 'Régénérer l’image de départ' : 'Créer l’image de départ');
  }
  if (animateBtn) {
    const active = hasActiveVideoJob();
    animateBtn.disabled = !state.videoStill || active || !state.apiKeys.length;
    animateBtn.textContent = active ? 'Vidéo en cours…' : 'Animer en vidéo';
  }
}
function renderVideoPanel() {
  ensureVideoSelectOptions();
  applyVideoStateToControls();
  renderModelChips();
  renderProductChips();
  renderVideoFormatBox();
  renderVideoStill();
  renderVideoJobs();
  updateVideoMotionHint();
  updateVideoCostHint();
  updateVideoKeyWarning();
  refreshVideoActionButtons();
}
function buildVideoStillRequest() {
  const format = getVideoFormat();
  const model = getSelectedModel();
  const product = getSelectedProduct();
  const brief = effectiveBrief();
  const refs = collectRefs(format, model, product);
  let prompt = buildImagePrompt(format, Math.floor(Math.random() * 1000), model, product, brief, state.videoRatio, refs);
  prompt += '\n\nVIDEO STARTING FRAME: This image will be used as the first frame of a short video. Keep the composition stable, the subject and product in clear view, and the pose ready to move naturally. Do not add motion blur, text, captions, logos or watermarks.';
  return { format, model, product, refs, images: refs.map(r => r.dataUrl), prompt };
}
async function handleCreateVideoStill() {
  if (state.videoStillLoading) return;
  if (!state.apiKeys.length) { toast('Ajoute une clé API Agnes.', 'error'); openKeysModal(); return; }
  const format = getVideoFormat();
  const model = getSelectedModel();
  const product = getSelectedProduct();
  if (!product) { toast('Choisis un produit pour ce style.', 'error'); switchTab('products'); return; }
  if (format.usesModel && !model) { toast('Choisis un modèle pour ce style.', 'error'); switchTab('models'); return; }
  if (!VIDEO_RATIOS.includes(state.videoRatio)) state.videoRatio = format.ratio || '9:16';
  state.stopRequested = false;
  const mySeq = state.videoStillSeq;
  state.videoStillLoading = true;
  refreshVideoActionButtons();
  setFormStatus('videoStatus', 'Création de l’image de départ…', '');
  setStatus('Création de l’image de départ…', 'Modèle + produit → image 1K');
  try {
    const req = buildVideoStillRequest();
    const url = await apiImage(req.prompt, {
      images: req.images,
      ratio: state.videoRatio,
      quality: '1K',
      output: 'url',
      label: 'Image de départ vidéo'
    });
    if (mySeq !== state.videoStillSeq) {
      setFormStatus('videoStatus', 'La sélection a changé pendant la création : l’image a été ignorée.', '');
      toast('Sélection modifiée : image de départ ignorée', 'warn', 3200);
      return;
    }
    if (!url || !/^https?:\/\//i.test(url)) throw new Error("L’API n’a pas renvoyé d’URL publique pour l’image.");
    state.videoStill = {
      url: url,
      prompt: req.prompt,
      formatId: req.format.id,
      formatName: req.format.name,
      ratio: state.videoRatio,
      modelName: req.model ? req.model.name : '',
      productName: req.product ? req.product.name : '',
      createdAt: Date.now()
    };
    setFormStatus('videoStatus', 'Image de départ prête. Tu peux l’animer.', 'ok');
    toast('Image de départ prête', 'success');
  } catch (e) {
    const em = e && e.message ? e.message : 'erreur inconnue';
    setFormStatus('videoStatus', 'Erreur : ' + em, 'error');
    log('Image de départ vidéo : ' + em, 'err');
    toast('Création de l’image de départ impossible', 'error');
  } finally {
    state.videoStillLoading = false;
    refreshVideoActionButtons();
    renderVideoStill();
    updateVideoCostHint();
    releaseStatus();
  }
}
function handleCreateVideoJob() {
  if (!state.apiKeys.length) { toast('Ajoute une clé API Agnes.', 'error'); openKeysModal(); return; }
  if (!state.videoStill) { toast('Crée d’abord l’image de départ.', 'error'); return; }
  if (!/^https?:\/\//i.test(state.videoStill.url)) { toast('L’image de départ doit avoir une URL publique.', 'error'); return; }
  if (hasActiveVideoJob()) { toast('Une vidéo est déjà en cours. Attends qu’elle se termine.', 'warn', 3000); return; }
  const format = FORMAT_BY_ID[state.videoStill.formatId] || getVideoFormat();
  const motion = getVideoMotion();
  const seconds = String(state.videoSeconds || '5');
  const still = state.videoStill;
  const prompt = buildVideoPrompt(format, motion, seconds, state.videoNotes);
  const job = {
    id: newId('vid'),
    createdAt: Date.now(),
    status: 'queued',
    model: VIDEO_MODEL,
    mode: 'keyframe',
    size: '720P',
    ratio: still.ratio || state.videoRatio,
    seconds: seconds,
    motionId: motion.id,
    motionName: motion.name,
    notes: state.videoNotes || '',
    prompt: prompt,
    stillUrl: still.url,
    stillPrompt: still.prompt || '',
    formatId: format.id,
    formatName: format.name,
    formatIcon: format.icon,
    modelName: still.modelName || (getSelectedModel() ? getSelectedModel().name : ''),
    productName: still.productName || (getSelectedProduct() ? getSelectedProduct().name : ''),
    brand: (state.brief.brand || (getSelectedProduct() ? getSelectedProduct().brand : '')) || '',
    progress: 0,
    videoId: null,
    url: null,
    error: null
  };
  state.videoJobs.push(job);
  trimVideoJobs();
  saveVideoJobsLS();
  renderVideoJobs();
  setFormStatus('videoStatus', 'Vidéo en cours. Le studio suit la tâche.', '');
  refreshVideoActionButtons();
  startVideoWorker();
  toast('Vidéo lancée (' + seconds + ' s). Le studio suit la tâche et te prévient quand elle est prête.', 'success', 4200);
}
async function downloadVideoJob(id) {
  const job = findVideoJob(id);
  if (!job || !job.url) { toast('Vidéo indisponible.', 'error'); return; }
  const name = slugify((job.productName || 'produit') + '-' + (job.formatId || 'video') + '-video-' + (job.id || '')) + '.mp4';
  try {
    const res = await fetch(job.url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const blob = await res.blob();
    downloadBlob(blob, name);
    toast('Vidéo téléchargée', 'success');
  } catch (e) {
    try {
      const a = document.createElement('a');
      a.href = job.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { try { document.body.removeChild(a); } catch (er) {} }, 1200);
      toast('Ouverture de la vidéo dans un nouvel onglet : enregistre-la depuis là.', 'warn', 4200);
    } catch (er) {
      toast('Téléchargement impossible. Ouvre la vidéo depuis son adresse.', 'error', 3500);
    }
  }
}
function retryVideoJob(id) {
  const failed = findVideoJob(id);
  if (!failed) return;
  if (['queued', 'submitting', 'processing'].includes(failed.status)) return;
  if (hasActiveVideoJob()) { toast('Une vidéo est déjà en cours. Attends qu’elle se termine.', 'warn', 3000); return; }
  if (!failed.stillUrl) { toast('Image de départ introuvable pour cette vidéo. Crée une nouvelle image de départ.', 'error', 3500); return; }
  if (failed.error && /peut-être été créée|interrompu|interrupted/i.test(failed.error)) {
    if (!window.confirm('L’erreur précédente est ambiguë : une vidéo a peut-être déjà été créée sur ton compte Agnes. Vérifie avant de relancer. Relancer quand même ?')) return;
  }
  const format = FORMAT_BY_ID[failed.formatId] || getVideoFormat();
  const motion = VIDEO_MOTIONS.find(m => m.id === failed.motionId) || getVideoMotion();
  const seconds = String(failed.seconds || state.videoSeconds || '5');
  const prompt = failed.prompt || buildVideoPrompt(format, motion, seconds, failed.notes || '');
  const job = {
    id: newId('vid'),
    createdAt: Date.now(),
    status: 'queued',
    retryOf: failed.id,
    model: failed.model || VIDEO_MODEL,
    mode: 'keyframe',
    size: '720P',
    ratio: failed.ratio || '9:16',
    seconds: seconds,
    motionId: failed.motionId || motion.id,
    motionName: failed.motionName || motion.name,
    notes: failed.notes || '',
    prompt: prompt,
    stillUrl: failed.stillUrl,
    stillPrompt: failed.stillPrompt || '',
    formatId: failed.formatId || format.id,
    formatName: failed.formatName || format.name,
    formatIcon: failed.formatIcon || format.icon,
    modelName: failed.modelName || '',
    productName: failed.productName || '',
    brand: failed.brand || '',
    progress: 0,
    videoId: null,
    url: null,
    error: null
  };
  state.videoJobs.push(job);
  trimVideoJobs();
  saveVideoJobsLS();
  renderVideoJobs();
  setFormStatus('videoStatus', 'Nouvelle tentative lancée. Le studio suit la tâche.', '');
  refreshVideoActionButtons();
  startVideoWorker();
  toast('Nouvelle tentative lancée', 'success', 2600);
}
async function deleteVideoJob(id) {
  const job = findVideoJob(id);
  if (!job) return;
  if (['queued', 'submitting', 'processing'].includes(job.status)) {
    toast('Cette vidéo est encore en cours. Attends la fin avant de la supprimer.', 'warn', 3000);
    return;
  }
  if (!window.confirm('Supprimer cette vidéo de l’historique ? Le fichier déjà téléchargé n’est pas affecté.')) return;
  state.videoJobs = state.videoJobs.filter(j => j.id !== id);
  saveVideoJobsLS();
  renderVideoJobs();
  refreshVideoActionButtons();
  toast('Vidéo supprimée de l’historique', 'success', 1800);
}

/* ============================== PACKS / VENDRE ============================== */
function renderPacks() {
  const grid = $('packsGrid');
  if (!grid) return;
  grid.innerHTML = PACKS.map(p => {
    const formats = p.formats.map(id => FORMAT_BY_ID[id]).filter(Boolean);
    const chips = formats.map(f => '<span class="pack-format">' + f.icon + ' ' + esc(f.name) + '</span>').join('');
    return '<article class="pack-card">' +
      '<div class="pack-top"><span class="pack-icon">' + p.icon + '</span><div><h2 class="pack-name">' + esc(p.name) + '</h2>' +
      '<div class="pack-count">' + formats.length + ' visuel' + (formats.length > 1 ? 's' : '') + ' · 1 par format</div></div>' +
      '<span class="pack-price">' + esc(p.price) + '</span></div>' +
      '<p class="pack-desc">' + esc(p.desc) + '</p>' +
      '<div class="pack-formats">' + chips + '</div>' +
      '<div class="pack-actions"><button class="btn btn-primary btn-sm" data-action="launch-pack" data-id="' + esc(p.id) + '">Lancer le pack</button>' +
      '<span class="pack-count">à vendre ' + esc(p.price) + '</span></div>' +
      '</article>';
  }).join('');
  renderPacksSelection();
}
function renderSell() {
  const offers = $('offersGrid');
  if (offers) {
    offers.innerHTML = OFFERS.map(o => {
      const p = PACK_BY_ID[o.id];
      return '<article class="offer-card">' +
        '<div class="offer-head"><span class="pack-icon">' + (p ? p.icon : '📦') + '</span>' +
        '<h3 class="offer-title">' + esc(o.title) + '</h3>' +
        '<span class="offer-price">' + esc(o.price) + '</span></div>' +
        '<p class="offer-detail">' + esc(o.detail) + '</p>' +
        '<button class="btn btn-primary btn-sm" data-action="launch-pack" data-id="' + esc(o.id) + '">Lancer ce pack</button>' +
        '</article>';
    }).join('');
  }
  const dm = $('pitchDM');
  if (dm) dm.textContent = PITCH_DM;
  const mail = $('pitchEmail');
  if (mail) mail.textContent = PITCH_EMAIL;
  const check = $('checklist');
  if (check) check.innerHTML = CHECKLIST.map(x => '<li>' + esc(x) + '</li>').join('');
  const note = $('whiteLabelNote');
  if (note) note.textContent = WHITE_LABEL_NOTE;
}
function handleLaunchPack(id) {
  const pack = PACK_BY_ID[id];
  if (!pack) { toast('Pack inconnu.', 'error'); return; }
  const withCopy = !!($('packCopyChk') && $('packCopyChk').checked);
  const res = enqueuePack(pack, { quality: state.currentQuality });
  if (!res.ok) {
    toast(res.error, 'error');
    if (!state.apiKeys.length) openKeysModal();
    else switchTab('studio');
    return;
  }
  switchTab('studio');
  toast(pack.name + ' lancé : ' + res.tasks.length + ' visuel' + (res.tasks.length > 1 ? 's' : ''), 'success', 3200);
  if (withCopy) setTimeout(() => { handleGenerateCopy(); }, 400);
}

/* ============================== LIVRABLES ============================== */
function renderLibrary() {
  const grid = $('libraryGrid');
  const empty = $('libraryEmpty');
  const count = $('libraryCount');
  if (count) count.textContent = state.library.length + ' visuel' + (state.library.length > 1 ? 's' : '');
  if (grid) {
    grid.innerHTML = state.library.map(item =>
      '<article class="asset-card">' +
      '<div class="asset-thumb" data-action="open-library" data-id="' + esc(item.id) + '" style="cursor:zoom-in">' +
      (item.thumb || item.dataUrl ? '<img src="' + esc(item.thumb || item.dataUrl) + '" alt="">' : '<div class="noimg">🖼️</div>') +
      '</div>' +
      '<div class="asset-body">' +
      '<h3 class="asset-name">' + (item.formatIcon || '') + ' ' + esc(item.formatName || 'Visuel') + '</h3>' +
      '<div class="asset-meta">' + [item.productName, item.modelName].filter(Boolean).map(esc).join(' · ') + '</div>' +
      '<div class="asset-meta">' + esc(new Date(item.createdAt || Date.now()).toLocaleDateString('fr-FR')) + (item.ratio ? ' · ' + esc(item.ratio) : '') + '</div>' +
      '<div class="asset-actions">' +
      '<button class="btn btn-dark btn-sm" data-action="download-library-item" data-id="' + esc(item.id) + '">Télécharger</button>' +
      '<button class="btn btn-ghost btn-sm" data-action="open-library" data-id="' + esc(item.id) + '">Voir</button>' +
      '<button class="btn btn-ghost btn-sm danger" data-action="delete-library" data-id="' + esc(item.id) + '">Supprimer</button>' +
      '</div></div></article>'
    ).join('');
  }
  if (empty) {
    const none = state.library.length === 0;
    empty.classList.toggle('hidden', !none);
    if (none) empty.textContent = 'Aucun livrable pour l’instant. Génère une photo, puis clique « Sauver » sur sa vignette, ou lance un pack.';
  }
}

/* ============================== HABILLAGE (TEXTE SUR IMAGE) ============================== */
const CV_DISPLAY = '"Avenir Next Condensed", "Avenir Next", "Helvetica Neue", Arial, sans-serif';
const CV_BODY = '"Avenir Next", "Helvetica Neue", Arial, sans-serif';

function canvasRoundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
function fitCvFont(ctx, text, maxWidth, start, min, weight, family) {
  let size = start;
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  while (size > min) {
    ctx.font = weight + ' ' + size + 'px ' + family;
    let widest = 0;
    for (const w of words) widest = Math.max(widest, ctx.measureText(w).width);
    if (widest <= maxWidth) break;
    size -= 2;
  }
  ctx.font = weight + ' ' + size + 'px ' + family;
  return size;
}
function wrapCv(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let idx = 0;
  while (idx < words.length && lines.length < maxLines) {
    let line = words[idx++];
    while (idx < words.length) {
      const test = line + ' ' + words[idx];
      if (ctx.measureText(test).width <= maxWidth) { line = test; idx++; }
      else break;
    }
    lines.push(line);
  }
  if (idx < words.length && lines.length) {
    let last = lines[lines.length - 1] || '';
    while (last && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = last.trim() + '…';
  }
  return lines;
}
function drawOverlayCta(ctx, x, y, text, size) {
  ctx.font = '700 ' + size + 'px ' + CV_BODY;
  const tw = ctx.measureText(text).width;
  const px = size * 0.85;
  const w = tw + px * 2;
  const h = size * 2.0;
  canvasRoundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = '#ff5a36';
  ctx.fill();
  ctx.fillStyle = '#15170f';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + px, y + h / 2 + 1);
  ctx.textBaseline = 'top';
}
function drawAdOverlay(ctx, W, H, img, o) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(img, 0, 0, W, H);
  const style = o.style || 'bar';
  const dark = style !== 'clean';
  const pad = W * 0.06;
  const gap = W * 0.018;
  const maxW = W - pad * 2;
  const brand = (o.brand || '').trim();
  const headline = (o.headline || '').trim();
  const sub = (o.sub || '').trim();
  const cta = (o.cta || '').trim();
  const price = (o.price || '').trim();
  const brandSize = W * 0.026;
  const subSize = W * 0.031;
  const ctaSize = W * 0.028;

  let brandLines = [];
  if (brand) {
    ctx.font = '700 ' + brandSize + 'px ' + CV_BODY;
    brandLines = wrapCv(ctx, brand.toUpperCase(), maxW, 1);
  }
  let headSize = W * 0.078;
  if (headline) headSize = fitCvFont(ctx, headline, maxW, headSize, W * 0.032, '800', CV_DISPLAY);
  ctx.font = '800 ' + headSize + 'px ' + CV_DISPLAY;
  const headLines = headline ? wrapCv(ctx, headline, maxW, 2) : [];
  ctx.font = '500 ' + subSize + 'px ' + CV_BODY;
  const subLines = sub ? wrapCv(ctx, sub, maxW, 2) : [];

  const brandLH = brandSize * 1.3;
  const headLH = headSize * 1.06;
  const subLH = subSize * 1.28;
  const ctaH = cta ? ctaSize * 2.0 : 0;
  const blocks = [];
  if (brandLines.length) blocks.push({ type: 'brand', h: brandLH, lines: brandLines });
  if (headLines.length) blocks.push({ type: 'head', h: headLines.length * headLH, lines: headLines });
  if (subLines.length) blocks.push({ type: 'sub', h: subLines.length * subLH, lines: subLines });
  if (cta) blocks.push({ type: 'cta', h: ctaH, lines: [] });
  const totalH = blocks.reduce((a, b) => a + b.h, 0) + Math.max(0, blocks.length - 1) * gap;

  let top;
  if (style === 'bar') {
    top = H - pad - totalH;
    const gTop = Math.max(0, top - W * 0.16);
    const grad = ctx.createLinearGradient(0, gTop, 0, H);
    grad.addColorStop(0, 'rgba(9,10,8,0)');
    grad.addColorStop(1, 'rgba(9,10,8,0.92)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, gTop, W, H - gTop);
  } else if (style === 'top') {
    top = pad;
    const gBot = Math.min(H, pad + totalH + W * 0.18);
    const grad = ctx.createLinearGradient(0, 0, 0, gBot);
    grad.addColorStop(0, 'rgba(9,10,8,0.92)');
    grad.addColorStop(1, 'rgba(9,10,8,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, gBot);
  } else {
    const bandPad = pad * 0.75;
    const bandTop = H - totalH - bandPad * 2;
    ctx.fillStyle = '#f4f1e8';
    ctx.fillRect(0, bandTop, W, H - bandTop);
    ctx.fillStyle = '#ff5a36';
    ctx.fillRect(0, bandTop, W, Math.max(4, W * 0.006));
    top = bandTop + bandPad;
  }

  const cBrand = dark ? '#ff876b' : '#6c7060';
  const cHead = dark ? '#f8f5ec' : '#15170f';
  const cSub = dark ? 'rgba(248,245,236,0.86)' : '#3f4337';
  let y = top;
  blocks.forEach((b, i) => {
    if (i > 0) y += gap;
    if (b.type === 'brand') {
      ctx.font = '700 ' + brandSize + 'px ' + CV_BODY;
      ctx.fillStyle = cBrand;
      ctx.textBaseline = 'top';
      ctx.fillText(b.lines[0] || '', pad, y);
      y += b.h;
    } else if (b.type === 'head') {
      ctx.font = '800 ' + headSize + 'px ' + CV_DISPLAY;
      ctx.fillStyle = cHead;
      ctx.textBaseline = 'top';
      b.lines.forEach((line, li) => ctx.fillText(line, pad, y + li * headLH));
      y += b.h;
    } else if (b.type === 'sub') {
      ctx.font = '500 ' + subSize + 'px ' + CV_BODY;
      ctx.fillStyle = cSub;
      ctx.textBaseline = 'top';
      b.lines.forEach((line, li) => ctx.fillText(line, pad, y + li * subLH));
      y += b.h;
    } else if (b.type === 'cta') {
      drawOverlayCta(ctx, pad, y, cta, ctaSize);
      y += b.h;
    }
  });

  if (price) {
    let ps = W * 0.034;
    ctx.font = '800 ' + ps + 'px ' + CV_BODY;
    const maxPW = W * 0.55;
    while (ctx.measureText(price).width + ps * 1.6 > maxPW && ps > W * 0.018) {
      ps -= 2;
      ctx.font = '800 ' + ps + 'px ' + CV_BODY;
    }
    const padX = ps * 0.8;
    const bh = ps * 2.1;
    const bw = ctx.measureText(price).width + padX * 2;
    const bx = W - pad - bw;
    const by = style === 'top' ? H - pad - bh : pad;
    canvasRoundRect(ctx, bx, by, bw, bh, bh * 0.28);
    ctx.fillStyle = '#ff5a36';
    ctx.fill();
    ctx.fillStyle = '#15170f';
    ctx.textBaseline = 'middle';
    ctx.fillText(price, bx + padX, by + bh / 2 + 1);
    ctx.textBaseline = 'top';
  }
}
function overlayDefaults(item) {
  const product = getSelectedProduct();
  const format = FORMAT_BY_ID[item.formatId];
  const brand = item.brand || (product && product.brand) || '';
  const copy = state.copy ? state.copy : null;
  return {
    style: 'bar',
    brand: brand,
    headline: (copy && copy.headline) || (format ? format.name : 'Ton offre'),
    sub: item.offer || (product && product.offer) || '',
    cta: (copy && copy.cta) || 'Découvrir',
    price: ''
  };
}
function openOverlayEditor(item) {
  if (!item || !item.dataUrl) { toast('Image introuvable.', 'error'); return; }
  const d = overlayDefaults(item);
  const html = '<div class="overlay-layout">' +
    '<div class="overlay-preview"><canvas id="overlayCanvas"></canvas></div>' +
    '<div class="overlay-controls">' +
    '<label class="field"><span>Style</span><select id="ovStyle">' +
    '<option value="bar">Bandeau bas (sombre)</option>' +
    '<option value="top">Accroche en haut</option>' +
    '<option value="clean">Bandeau papier</option>' +
    '</select></label>' +
    '<label class="field"><span>Marque</span><input type="text" id="ovBrand" value="' + esc(d.brand) + '" autocomplete="off"></label>' +
    '<label class="field"><span>Titre</span><input type="text" id="ovHeadline" value="' + esc(d.headline) + '" autocomplete="off"></label>' +
    '<label class="field"><span>Sous-titre ou offre</span><input type="text" id="ovSub" value="' + esc(d.sub) + '" autocomplete="off"></label>' +
    '<label class="field"><span>CTA</span><input type="text" id="ovCta" value="' + esc(d.cta) + '" autocomplete="off"></label>' +
    '<label class="field"><span>Prix ou badge</span><input type="text" id="ovPrice" value="' + esc(d.price) + '" autocomplete="off"></label>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">' +
    '<button class="btn btn-primary btn-sm" data-action="overlay-download">Télécharger le visuel</button>' +
    '<button class="btn btn-ghost btn-sm" data-action="overlay-save">Sauver dans Livrables</button>' +
    '</div>' +
    '<p class="hint">Le texte est ajouté proprement par l’application : plus net que du texte généré par l’IA. Les champs sont pré-remplis avec les derniers textes — modifie-les librement.</p>' +
    '</div></div>';
  showModal('Habiller le visuel', html, { modalClass: 'wide' });
  overlayState = { src: item.dataUrl, item: item, img: null, failed: false, loaded: false };
  const img = new Image();
  img.onload = () => { if (overlayState) { overlayState.img = img; overlayState.loaded = true; overlayState.failed = false; renderOverlayPreview(); } };
  img.onerror = () => { if (overlayState) { overlayState.failed = true; renderOverlayPreview(); } };
  img.src = item.dataUrl;
  ['ovStyle', 'ovBrand', 'ovHeadline', 'ovSub', 'ovCta', 'ovPrice'].forEach(id => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('input', renderOverlayPreview);
    el.addEventListener('change', renderOverlayPreview);
  });
  renderOverlayPreview();
}
function renderOverlayPreview() {
  const canvas = $('overlayCanvas');
  if (!canvas || !overlayState) return;
  const W = 1440;
  if (!overlayState.img || !overlayState.img.naturalWidth) {
    const H = 1920;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#161912';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#a8a798';
    ctx.font = '600 42px ' + CV_BODY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(overlayState.failed ? 'Image indisponible' : 'Chargement de l’image…', W / 2, H / 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    return;
  }
  const img = overlayState.img;
  const ratio = img.naturalHeight / img.naturalWidth;
  const H = Math.round(W * ratio);
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  drawAdOverlay(ctx, W, H, img, {
    style: ($('ovStyle') || {}).value || 'bar',
    brand: ($('ovBrand') || {}).value || '',
    headline: ($('ovHeadline') || {}).value || '',
    sub: ($('ovSub') || {}).value || '',
    cta: ($('ovCta') || {}).value || '',
    price: ($('ovPrice') || {}).value || ''
  });
}
async function saveOverlayToLibrary() {
  if (!overlayState) return;
  const canvas = $('overlayCanvas');
  if (!canvas) return;
  const dataUrl = canvas.toDataURL('image/png');
  const base = overlayState.item;
  const thumb = await makeThumb(dataUrl, 420);
  const item = {
    id: newId('lib'),
    createdAt: Date.now(),
    dataUrl: dataUrl,
    thumb: thumb,
    formatId: base.formatId || 'visuel',
    formatName: (base.formatName || 'Visuel') + ' · habillé',
    formatIcon: base.formatIcon || '🎨',
    group: base.group || '',
    modelName: base.modelName || '',
    productName: base.productName || '',
    brand: base.brand || '',
    offer: base.offer || '',
    ratio: base.ratio || '',
    quality: base.quality || '',
    prompt: base.prompt || '',
    seq: base.seq || ''
  };
  const ok = await dbPut('library', item);
  if (ok === false) { toast('Stockage plein : impossible de sauvegarder.', 'error'); return; }
  state.library.unshift(item);
  renderLibrary();
  toast('Visuel habillé sauvegardé dans Livrables', 'success');
}
function overlayDownload() {
  if (!overlayState) return;
  const canvas = $('overlayCanvas');
  if (!canvas) return;
  const base = overlayState.item;
  const dataUrl = canvas.toDataURL('image/png');
  downloadDataUrl(dataUrl, slugify((base.productName || 'produit') + '-' + (base.formatId || 'visuel') + '-habille') + '.png');
  toast('Visuel téléchargé', 'success');
}

/* ============================== ACTIONS GLOBALES ============================== */
async function onGlobalClick(e) {
  const el = e.target.closest ? e.target.closest('[data-action]') : null;
  if (!el) return;
  const action = el.dataset.action;
  const id = el.dataset.id || '';
  const uid = el.dataset.uid || '';
  try {
    switch (action) {
      case 'open-keys': openKeysModal(); break;
      case 'close-modal': closeModal(); break;
      case 'open-settings': openSettingsModal(); break;
      case 'open-log': openLogModal(); break;
      case 'go-models': switchTab('models'); break;
      case 'go-products': switchTab('products'); break;
      case 'go-packs': switchTab('packs'); break;
      case 'go-sell': switchTab('sell'); break;
      case 'go-library': switchTab('library'); break;
      case 'open-format-picker': openFormatPicker(); break;
      case 'open-video-format-picker': openVideoFormatPicker(); break;
      case 'picker-group':
        state.pickerGroup = el.dataset.group === 'ad' ? 'ad' : 'ugc';
        showFormatPicker();
        break;
      case 'pick-format': {
        const f = FORMAT_BY_ID[id];
        if (!f) break;
        if (state.pickerTarget === 'video') {
          state.videoFormatId = f.id;
          state.videoRatio = VIDEO_RATIOS.includes(f.ratio) ? f.ratio : '9:16';
          saveVideoSettingsLS();
          invalidateVideoStill();
          state.pickerTarget = 'image';
          closeModal();
          renderVideoPanel();
          toast('Style vidéo « ' + f.name + ' » sélectionné', 'success', 1800);
          break;
        }
        state.currentFormat = f.id;
        state.currentRatio = f.ratio;
        saveSelectionLS();
        const ratioEl = $('ratioSelect');
        if (ratioEl) ratioEl.value = f.ratio;
        closeModal();
        renderFormatCurrent();
        renderEmptyState();
        toast('Format « ' + f.name + ' » sélectionné', 'success', 1800);
        break;
      }
      case 'create-video-still': await handleCreateVideoStill(); break;
      case 'create-video': handleCreateVideoJob(); break;
      case 'download-video': await downloadVideoJob(id); break;
      case 'retry-video-job': retryVideoJob(id); break;
      case 'delete-video-job': await deleteVideoJob(id); break;
      case 'copy-video-prompt': {
        const job = findVideoJob(id);
        if (!job) break;
        const ok = await copyText(job.prompt || '');
        toast(ok ? 'Prompt vidéo copié' : 'Copie impossible', ok ? 'success' : 'error', 1500);
        break;
      }
      case 'model-mode': setModelMode(el.dataset.mode); break;
      case 'clear-model-photo':
        state.modelPhoto = null;
        if ($('modelPhotoInput')) $('modelPhotoInput').value = '';
        if ($('modelPhotoPreview')) $('modelPhotoPreview').classList.add('hidden');
        if ($('modelPhotoPreviewImg')) $('modelPhotoPreviewImg').removeAttribute('src');
        setFormStatus('modelFormStatus', '', '');
        updateCreateModelLabel();
        break;
      case 'clear-product-photo':
        state.productPhoto = null;
        if ($('productPhotoInput')) $('productPhotoInput').value = '';
        if ($('productPhotoPreview')) $('productPhotoPreview').classList.add('hidden');
        if ($('productPhotoPreviewImg')) $('productPhotoPreviewImg').removeAttribute('src');
        setFormStatus('productFormStatus', '', '');
        if ($('createProductBtn') && !$('createProductBtn').disabled) $('createProductBtn').textContent = 'Enregistrer le produit';
        break;
      case 'create-model': await onCreateModel(); break;
      case 'create-product': await onCreateProduct(); break;
      case 'use-model': selectModel(id); switchTab('studio'); toast('Modèle sélectionné', 'success', 1800); break;
      case 'delete-model': {
        const m = state.models.find(x => x.id === id);
        if (!m) break;
        if (!window.confirm('Supprimer le modèle « ' + m.name + ' » ? Les visuels déjà générés ne changent pas.')) break;
        const wasSelected = state.selectedModelId === id;
        await dbDel('models', id);
        state.models = state.models.filter(x => x.id !== id);
        if (wasSelected) state.selectedModelId = state.models.length ? state.models[0].id : null;
        saveSelectionLS();
        if (wasSelected) invalidateVideoStill();
        renderModels(); renderModelChips(); renderEmptyState(); renderPacksSelection();
        toast('Modèle supprimé', 'success', 1800);
        break;
      }
      case 'use-product': selectProduct(id); switchTab('studio'); toast('Produit sélectionné', 'success', 1800); break;
      case 'delete-product': {
        const p = state.products.find(x => x.id === id);
        if (!p) break;
        if (!window.confirm('Supprimer le produit « ' + p.name + ' » ?')) break;
        const wasSelected = state.selectedProductId === id;
        await dbDel('products', id);
        state.products = state.products.filter(x => x.id !== id);
        if (wasSelected) state.selectedProductId = state.products.length ? state.products[0].id : null;
        saveSelectionLS();
        if (wasSelected) invalidateVideoStill();
        renderProducts(); renderProductChips(); renderEmptyState(); renderPacksSelection();
        toast('Produit supprimé', 'success', 1800);
        break;
      }
      case 'select-model': selectModel(id || null); break;
      case 'select-product': selectProduct(id || null); break;
      case 'generate': {
        if (!state.apiKeys.length) { toast('Ajoute une clé API Agnes.', 'error'); openKeysModal(); break; }
        const format = FORMAT_BY_ID[state.currentFormat];
        if (!format) { toast('Choisis un format.', 'error'); break; }
        if (!getSelectedProduct()) { toast('Choisis un produit (onglet Produits).', 'error'); switchTab('products'); break; }
        if (format.usesModel && !getSelectedModel()) { toast('Choisis un modèle (onglet Modèles).', 'error'); switchTab('models'); break; }
        const count = clamp($('countInput') ? $('countInput').value : state.currentCount, 1, 20);
        if ($('countInput')) $('countInput').value = count;
        state.currentCount = count;
        saveSelectionLS();
        const res = enqueueFormat(format, count, { ratio: state.currentRatio, quality: state.currentQuality });
        if (!res.ok) { toast(res.error, 'error'); break; }
        toast(count + ' photo' + (count > 1 ? 's' : '') + ' « ' + format.name + ' » lancée' + (count > 1 ? 's' : ''), 'success', 2200);
        break;
      }
      case 'stop-generation': stopGeneration(); break;
      case 'save-shot': {
        const task = findTask(uid);
        if (!task) break;
        if (task.saved) { toast('Déjà sauvegardé', 'warn', 1600); break; }
        if (task.status !== 'done') { toast('L’image n’est pas encore prête.', 'warn'); break; }
        const item = await saveTaskToLibrary(task);
        if (item) { updateTaskCard(task); renderLibrary(); toast('Image sauvegardée dans Livrables', 'success', 1800); }
        else toast('Sauvegarde impossible (stockage plein ?)', 'error');
        break;
      }
      case 'download-shot': {
        const task = findTask(uid);
        if (!task || !task.dataUrl) break;
        downloadDataUrl(task.dataUrl, taskFileName(task));
        toast('Téléchargement lancé', 'success', 1500);
        break;
      }
      case 'open-shot': {
        const task = findTask(uid);
        if (task) showLightboxTask(task);
        break;
      }
      case 'open-overlay': {
        const task = findTask(uid);
        if (task) {
          openOverlayEditor({
            dataUrl: task.dataUrl, formatId: task.formatId, formatName: task.formatName,
            formatIcon: task.formatIcon, group: task.group, modelName: task.modelName,
            productName: task.productName, brand: task.brand, offer: task.offer,
            ratio: task.ratio, quality: task.quality, prompt: task.prompt, seq: task.seq
          });
        }
        break;
      }
      case 'copy-prompt': {
        const task = findTask(uid);
        if (!task) break;
        const ok = await copyText(task.prompt || '');
        toast(ok ? 'Prompt copié' : 'Copie impossible', ok ? 'success' : 'error', 1500);
        break;
      }
      case 'save-all': {
        const todo = state.tasks.filter(t => t.status === 'done' && !t.saved);
        if (!todo.length) { toast('Tout est déjà sauvegardé.', 'warn', 1600); break; }
        const btn = $('saveAllBtn');
        setBusy(btn, true, 'Sauvegarde…');
        let n = 0;
        for (const t of todo) {
          const item = await saveTaskToLibrary(t);
          if (item && item.id) n++;
          updateTaskCard(t);
        }
        setBusy(btn, false);
        renderLibrary();
        toast(n + ' image' + (n > 1 ? 's' : '') + ' sauvegardée' + (n > 1 ? 's' : ''), 'success', 2000);
        break;
      }
      case 'zip-results': {
        const done = state.tasks.filter(t => t.status === 'done' && t.dataUrl);
        if (!done.length) { toast('Aucune image prête.', 'error'); break; }
        downloadZipOf(done, 'planche-ugc-pub.zip');
        break;
      }
      case 'clear-results': {
        if (state.workersRunning || state.queue.length) { toast('Attends la fin ou clique « Arrêter » avant de vider la planche.', 'warn', 3000); break; }
        if (!state.tasks.length) break;
        if (!window.confirm('Vider la planche ? Les visuels non sauvegardés seront perdus.')) break;
        state.tasks = [];
        state.queue = [];
        const grid = $('resultsGrid');
        if (grid) grid.innerHTML = '';
        refreshProgressUI();
        renderEmptyState();
        toast('Planche vidée', 'warn', 1600);
        break;
      }
      case 'gen-copy': await handleGenerateCopy(); break;
      case 'copy-copy': {
        const txt = copySectionText(el.dataset.what || 'all');
        if (!txt) { toast('Rien à copier.', 'warn', 1400); break; }
        const ok = await copyText(txt);
        toast(ok ? 'Copié' : 'Copie impossible', ok ? 'success' : 'error', 1400);
        break;
      }
      case 'copy-pitch': {
        const txt = el.dataset.which === 'email' ? PITCH_EMAIL : PITCH_DM;
        const ok = await copyText(txt);
        toast(ok ? 'Message copié' : 'Copie impossible', ok ? 'success' : 'error', 1400);
        break;
      }
      case 'copy-logs': {
        const txt = state.logs.map(l => l.t + ' ' + l.msg).join('\n');
        const ok = await copyText(txt);
        toast(ok ? 'Journal copié' : 'Copie impossible', ok ? 'success' : 'error', 1400);
        break;
      }
      case 'launch-pack': handleLaunchPack(id); break;
      case 'open-library': {
        const item = findLibraryItem(id);
        if (item) showLightboxLibrary(item);
        break;
      }
      case 'open-overlay-lib': {
        const item = findLibraryItem(id);
        if (item) openOverlayEditor(item);
        break;
      }
      case 'download-library-item': {
        const item = findLibraryItem(id);
        if (!item) break;
        downloadDataUrl(item.dataUrl, libraryFileName(item));
        toast('Téléchargement lancé', 'success', 1500);
        break;
      }
      case 'delete-library': {
        const item = findLibraryItem(id);
        if (!item) break;
        if (!window.confirm('Supprimer ce livrable ?')) break;
        await deleteLibraryItem(id);
        closeModal();
        renderLibrary();
        toast('Livrable supprimé', 'success', 1600);
        break;
      }
      case 'download-library': {
        if (!state.library.length) { toast('La bibliothèque est vide.', 'warn'); break; }
        downloadZipOf(state.library, 'livrables-ugc-pub.zip');
        break;
      }
      case 'clear-library': {
        if (!state.library.length) break;
        if (!window.confirm('Vider toute la bibliothèque de livrables ? Cette action est définitive.')) break;
        for (const item of state.library.slice()) await dbDel('library', item.id);
        state.library = [];
        renderLibrary();
        toast('Bibliothèque vidée', 'warn', 1800);
        break;
      }
      case 'keys-validate': await validateKeysFromInput(); break;
      case 'keys-clear': {
        if (!state.apiKeys.length) break;
        if (!window.confirm('Effacer toutes les clés enregistrées ?')) break;
        state.apiKeys = [];
        writeLS(LS.keys, []);
        updateKeysBadge();
        closeModal();
        renderEmptyState();
        refreshVideoActionButtons();
        toast('Clés effacées', 'warn', 1600);
        break;
      }
      case 'settings-save': {
        const model = $('setImageModel');
        const pacing = $('setPacing');
        const showPrompts = $('setShowPrompts');
        if (model) state.settings.imageModel = model.value;
        if (pacing) state.settings.minIntervalMs = parseInt(pacing.value, 10) || 5000;
        if (showPrompts) state.settings.showPrompts = !!showPrompts.checked;
        saveSettingsLS();
        document.body.classList.toggle('show-prompts', !!state.settings.showPrompts);
        closeModal();
        updateGenerateLabel();
        toast('Réglages enregistrés', 'success', 1600);
        break;
      }
      case 'overlay-download': overlayDownload(); break;
      case 'overlay-save': await saveOverlayToLibrary(); break;
      default: break;
    }
  } catch (err) {
    log('Action ' + action + ' : ' + (err && err.message ? err.message : 'erreur'), 'err');
    toast('Action impossible : ' + (err && err.message ? err.message : 'erreur'), 'error', 3800);
  }
}

/* ============================== INITIALISATION ============================== */
function applySelectionToUI() {
  const b = state.brief || {};
  const setVal = (id, val, fallback) => { const el = $(id); if (el) el.value = val == null || val === '' ? (fallback || '') : val; };
  setVal('briefBrand', b.brand);
  setVal('briefOffer', b.offer);
  setVal('briefAudience', b.audience);
  setVal('briefTone', b.tone || 'naturel');
  setVal('briefPlatform', b.platform || 'Instagram');
  setVal('briefNotes', b.notes);
  setVal('countInput', String(state.currentCount || 2));
  setVal('ratioSelect', state.currentRatio || '9:16');
  setVal('qualitySelect', state.currentQuality || '2K');
  document.body.classList.toggle('show-prompts', !!state.settings.showPrompts);
}
function bind() {
  document.querySelectorAll('.tab-btn').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  const briefFields = {
    briefBrand: 'brand', briefOffer: 'offer', briefAudience: 'audience',
    briefTone: 'tone', briefPlatform: 'platform', briefNotes: 'notes'
  };
  Object.keys(briefFields).forEach(id => {
    const el = $(id);
    if (!el) return;
    const fn = () => {
      state.brief[briefFields[id]] = el.value;
      saveBriefLS();
      invalidateVideoStill();
    };
    el.addEventListener('input', fn);
    if (el.tagName === 'SELECT') el.addEventListener('change', fn);
  });
  const countEl = $('countInput');
  if (countEl) countEl.addEventListener('input', () => {
    const n = clamp(countEl.value, 1, 20);
    state.currentCount = n;
    saveSelectionLS();
    updateGenerateLabel();
  });
  const ratioEl = $('ratioSelect');
  if (ratioEl) ratioEl.addEventListener('change', () => {
    state.currentRatio = ratioEl.value;
    saveSelectionLS();
    updateGenerateLabel();
  });
  const qualityEl = $('qualitySelect');
  if (qualityEl) qualityEl.addEventListener('change', () => {
    state.currentQuality = qualityEl.value;
    saveSelectionLS();
    updateGenerateLabel();
    renderPacksSelection();
  });
  const vMotion = $('videoMotionSelect');
  if (vMotion) vMotion.addEventListener('change', () => {
    state.videoMotion = vMotion.value;
    saveVideoSettingsLS();
    updateVideoMotionHint();
  });
  const vSeconds = $('videoSecondsSelect');
  if (vSeconds) vSeconds.addEventListener('change', () => {
    state.videoSeconds = vSeconds.value;
    saveVideoSettingsLS();
    updateVideoCostHint();
  });
  const vRatio = $('videoRatioSelect');
  if (vRatio) vRatio.addEventListener('change', () => {
    state.videoRatio = vRatio.value;
    saveVideoSettingsLS();
    invalidateVideoStill();
    updateVideoCostHint();
    refreshVideoActionButtons();
  });
  const vNotes = $('videoNotes');
  if (vNotes) vNotes.addEventListener('input', () => {
    state.videoNotes = vNotes.value;
    saveVideoSettingsLS();
  });
  const modelFile = $('modelPhotoInput');
  if (modelFile) modelFile.addEventListener('change', onModelFile);
  const productFile = $('productPhotoInput');
  if (productFile) productFile.addEventListener('change', onProductFile);
  const modalRoot = $('modalRoot');
  if (modalRoot) modalRoot.addEventListener('click', e => {
    if (e.target && e.target.classList && e.target.classList.contains('modal-backdrop')) closeModal();
  });
  document.addEventListener('click', onGlobalClick);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('modalRoot') && $('modalRoot').classList.contains('open')) closeModal();
  });
  window.addEventListener('error', e => {
    log('Erreur JS : ' + (e.message || 'inconnue'), 'err');
  });
  window.addEventListener('unhandledrejection', e => {
    log('Promesse rejetée : ' + (e.reason && e.reason.message ? e.reason.message : String(e.reason)), 'err');
  });
}
async function init() {
  await initAppData();
  bind();
  applySelectionToUI();
  setModelMode(state.modelMode);
  updateKeysBadge();
  renderModelChips();
  renderProductChips();
  renderFormatCurrent();
  renderModels();
  renderProducts();
  renderPacks();
  renderLibrary();
  renderCopyPanel();
  renderSell();
  renderEmptyState();
  refreshProgressUI();
  renderVideoPanel();
  switchTab('studio', { keepScroll: true });
  startVideoWorker();
  log('Interface prête. Clés : ' + state.apiKeys.length + ' · Modèles : ' + state.models.length + ' · Produits : ' + state.products.length + ' · Vidéos : ' + state.videoJobs.length, 'ok');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

// Version installable (PWA) uniquement sur l'hébergement HTTPS.
// En local (http://127.0.0.1), on n'installe pas de service worker pour
// que les mises à jour des fichiers soient toujours immédiates.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
