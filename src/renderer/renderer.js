// Interface (processus de rendu). Aucun accès direct à Node :
// tout passe par window.api, exposé par le preload.

// ---------- État ----------
let I18N = {};
let lang = 'fr';
let settings = { language: 'fr', theme: 'light' };
let panier = { lignes: [] };

// ---------- Utilitaires ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

function t(key, params = {}) {
  let s = I18N[key] != null ? I18N[key] : key;
  for (const [k, v] of Object.entries(params)) s = s.replaceAll(`{${k}}`, v);
  return s;
}

function euro(n) {
  return Number(n).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-IE', {
    style: 'currency',
    currency: 'EUR',
  });
}

function dateLocale(iso) {
  return new Date(iso).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB');
}

async function chargerLangue(l) {
  try {
    const r = await fetch(`./i18n/${l}.json`);
    I18N = await r.json();
  } catch (e) {
    I18N = {}; // au pire, on affiche les clés
  }
}

function appliquerTraductions() {
  $$('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
  $$('[data-i18n-attr]').forEach((el) => {
    const [attr, key] = el.dataset.i18nAttr.split(':');
    el.setAttribute(attr, t(key));
  });
  document.documentElement.lang = lang;
}

// ---------- Navigation par onglets ----------
function activerVue(nom) {
  $$('.tab').forEach((b) => b.classList.toggle('is-active', b.dataset.view === nom));
  $$('.view').forEach((v) => v.classList.toggle('is-active', v.id === `view-${nom}`));
  if (nom === 'catalogue') chargerCatalogue();
  if (nom === 'ventes') chargerVentes();
  if (nom === 'caisse') $('#caisse-input').focus();
}

// ============================================================
//  CAISSE
// ============================================================
function totalPanier() {
  return Math.round(panier.lignes.reduce((s, l) => s + l.line_total, 0) * 100) / 100;
}

function ajouterAuPanier(produit, quantite = 1) {
  const ligne = panier.lignes.find((l) => l.product_id === produit.id);
  if (ligne) {
    ligne.quantity += quantite;
    ligne.line_total = Math.round(ligne.unit_price * ligne.quantity * 100) / 100;
  } else {
    panier.lignes.push({
      product_id: produit.id,
      product_name: produit.name,
      product_category: produit.category || null,
      unit_price: Number(produit.price),
      quantity: quantite,
      line_total: Math.round(Number(produit.price) * quantite * 100) / 100,
    });
  }
  rendrePanier();
}

function changerQuantite(productId, delta) {
  const l = panier.lignes.find((x) => x.product_id === productId);
  if (!l) return;
  l.quantity += delta;
  if (l.quantity <= 0) {
    panier.lignes = panier.lignes.filter((x) => x.product_id !== productId);
  } else {
    l.line_total = Math.round(l.unit_price * l.quantity * 100) / 100;
  }
  rendrePanier();
}

function retirerLigne(productId) {
  panier.lignes = panier.lignes.filter((x) => x.product_id !== productId);
  rendrePanier();
}

function rendrePanier() {
  const box = $('#panier-lignes');
  const vide = panier.lignes.length === 0;
  $('#panier-empty').hidden = !vide;
  $('#btn-valider').disabled = vide;
  $('#btn-vider').disabled = vide;

  box.innerHTML = panier.lignes
    .map(
      (l) => `
      <div class="ligne">
        <div>
          <div class="ligne-nom">${escapeHtml(l.product_name)}</div>
          <div class="ligne-pu">${euro(l.unit_price)}</div>
        </div>
        <div class="qty">
          <button data-act="moins" data-id="${l.product_id}">−</button>
          <span>${l.quantity}</span>
          <button data-act="plus" data-id="${l.product_id}">+</button>
        </div>
        <div class="ligne-total">${euro(l.line_total)}</div>
        <button class="ligne-x" data-act="retirer" data-id="${l.product_id}" title="${t('caisse.remove')}">✕</button>
      </div>`
    )
    .join('');

  $('#total-montant').textContent = euro(totalPanier());
}

async function chercherEtAjouter(q) {
  q = q.trim();
  if (!q) return;
  const produits = await window.api.produits.lister({ recherche: q });
  if (!produits.length) {
    $('#caisse-hint').textContent = t('caisse.not_found', { q });
    return;
  }
  // priorité à un code-barres exact, sinon premier résultat
  const exact = produits.find((p) => p.barcode === q);
  ajouterAuPanier(exact || produits[0]);
  $('#caisse-hint').textContent = '';
  $('#caisse-input').value = '';
}

async function validerVente() {
  if (panier.lignes.length === 0) return;
  const okConfirm = await window.api.ui.confirmer(
    t('caisse.validate'),
    `${t('caisse.total')} : ${euro(totalPanier())}`
  );
  if (!okConfirm) return;

  const payment_method = $('#paiement').value;
  try {
    const vente = await window.api.ventes.enregistrer(panier, { payment_method });
    panier = { lignes: [] };
    rendrePanier();
    const msg = $('#caisse-message');
    msg.innerHTML =
      `${escapeHtml(t('caisse.sale_done', { ticket: vente.ticket_number }))} ` +
      `<button class="btn-link" id="print-last">${escapeHtml(t('caisse.print_ticket'))}</button>`;
    $('#print-last').onclick = async () => {
      const r = await window.api.exporter.ticketPDF(vente.ticket_number);
      if (r.ok) msg.textContent = t('common.saved_to', { path: r.filePath });
    };
  } catch (err) {
    $('#caisse-message').textContent = err.message;
  }
}

// ============================================================
//  CATALOGUE
// ============================================================
async function chargerCatalogue() {
  const recherche = $('#cat-search').value || '';
  const produits = await window.api.produits.lister({ recherche });
  const tbody = $('#cat-rows');
  $('#cat-empty').hidden = produits.length > 0;

  tbody.innerHTML = produits
    .map(
      (p) => `
      <tr data-id="${p.id}">
        <td>${escapeHtml(p.name)}${p.brand ? ` <span class="ligne-pu">${escapeHtml(p.brand)}</span>` : ''}</td>
        <td class="mono">${escapeHtml(p.barcode || '—')}</td>
        <td class="num price-cell">${euro(p.price)}</td>
        <td><span class="tag">${t('catalogue.source_' + p.source)}</span></td>
        <td class="actions">
          <button class="btn-link" data-act="cart">${t('catalogue.add_to_cart')}</button>
          <button class="btn-link" data-act="price">${t('catalogue.edit_price')}</button>
          <button class="btn-link danger" data-act="remove">${t('catalogue.remove')}</button>
        </td>
      </tr>`
    )
    .join('');
}

function ouvrirFormulaireProduit() {
  const box = $('#cat-form');
  box.hidden = false;
  box.innerHTML = `
    <div class="form-grid">
      <label class="field full">
        <span>${t('form.barcode')}</span>
        <div style="display:flex; gap:8px;">
          <input id="f-barcode" type="text" inputmode="numeric" style="flex:1" />
          <button class="btn btn-ghost" id="f-lookup">${t('form.lookup')}</button>
        </div>
      </label>
      <label class="field full"><span>${t('form.name')}</span><input id="f-name" type="text" /></label>
      <label class="field"><span>${t('form.brand')}</span><input id="f-brand" type="text" /></label>
      <label class="field"><span>${t('form.category')}</span><input id="f-category" type="text" /></label>
      <label class="field"><span>${t('form.price')}</span><input id="f-price" type="number" min="0" step="0.01" /></label>
    </div>
    <div class="message" id="f-msg"></div>
    <div class="form-actions">
      <button class="btn btn-primary" id="f-save">${t('form.save')}</button>
      <button class="btn btn-ghost" id="f-cancel">${t('form.cancel')}</button>
    </div>`;

  let source = 'manual';

  $('#f-lookup').onclick = async () => {
    const barcode = $('#f-barcode').value.trim();
    if (!barcode) return;
    const r = await window.api.produits.chercherOFF(barcode);
    const msg = $('#f-msg');
    if (!r.ok) {
      msg.textContent = r.code === 'RESEAU' ? t('form.off_offline') : r.message;
      return;
    }
    if (!r.produit) {
      msg.textContent = t('form.off_notfound');
      return;
    }
    $('#f-name').value = r.produit.name || '';
    $('#f-brand').value = r.produit.brand || '';
    $('#f-category').value = r.produit.category || '';
    source = 'openfoodfacts';
    msg.textContent = t('form.off_found');
  };

  $('#f-save').onclick = async () => {
    const data = {
      barcode: $('#f-barcode').value.trim() || null,
      name: $('#f-name').value.trim(),
      brand: $('#f-brand').value.trim() || null,
      category: $('#f-category').value.trim() || null,
      price: $('#f-price').value,
      source,
    };
    if (!data.name || data.price === '') {
      $('#f-msg').textContent = t('form.required');
      return;
    }
    try {
      await window.api.produits.ajouter(data);
      box.hidden = true;
      chargerCatalogue();
    } catch (err) {
      $('#f-msg').textContent = err.message;
    }
  };

  $('#f-cancel').onclick = () => (box.hidden = true);
  $('#f-barcode').focus();
}

async function modifierPrix(tr, id) {
  const cell = $('.price-cell', tr);
  const actuel = cell.textContent;
  cell.innerHTML = `<input type="number" min="0" step="0.01" class="price-edit" style="width:90px" />`;
  const input = $('.price-edit', cell);
  input.focus();
  const valider = async () => {
    const v = input.value;
    if (v === '' || Number(v) < 0) {
      cell.textContent = actuel;
      return;
    }
    try {
      await window.api.produits.modifier(id, { price: Number(v) });
    } catch (e) {
      /* ignore */
    }
    chargerCatalogue();
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') valider();
    if (e.key === 'Escape') (cell.textContent = actuel);
  });
  input.addEventListener('blur', valider);
}

// ============================================================
//  VENTES
// ============================================================
async function chargerVentes() {
  const date = $('#ventes-date').value || null;
  const ventes = await window.api.ventes.lister({ date });
  const tbody = $('#ventes-rows');
  $('#ventes-empty').hidden = ventes.length > 0;

  tbody.innerHTML = ventes
    .map((v) => {
      const nbArticles = v.items.reduce((s, it) => s + it.quantity, 0);
      return `
        <tr>
          <td class="mono">${escapeHtml(v.ticket_number)}</td>
          <td>${escapeHtml(dateLocale(v.sold_at))}</td>
          <td class="num">${nbArticles}</td>
          <td class="num">${euro(v.total_amount)}</td>
          <td class="actions">
            <button class="btn-link" data-ticket="${escapeHtml(v.ticket_number)}">${t('ventes.print_pdf')}</button>
          </td>
        </tr>`;
    })
    .join('');
}

// ============================================================
//  RÉGLAGES
// ============================================================
async function changerLangue(l) {
  lang = l;
  settings.language = l;
  await chargerLangue(l);
  appliquerTraductions();
  // re-rendre les vues dépendantes de la langue
  rendrePanier();
  if ($('#view-catalogue').classList.contains('is-active')) chargerCatalogue();
  if ($('#view-ventes').classList.contains('is-active')) chargerVentes();
  await window.api.parametres.ecrire({ language: l });
  $('#params-message').textContent = t('params.saved');
}

async function changerTheme(theme) {
  settings.theme = theme;
  document.body.dataset.theme = theme;
  await window.api.parametres.ecrire({ theme });
  $('#params-message').textContent = t('params.saved');
}

// ============================================================
//  INITIALISATION + écouteurs
// ============================================================
async function init() {
  settings = (await window.api.parametres.lire()) || { language: 'fr', theme: 'light' };
  lang = settings.language || 'fr';
  document.body.dataset.theme = settings.theme || 'light';
  await chargerLangue(lang);
  appliquerTraductions();
  $('#set-langue').value = lang;
  $('#set-theme').value = settings.theme || 'light';
  rendrePanier();

  // Onglets
  $$('.tab').forEach((b) => (b.onclick = () => activerVue(b.dataset.view)));

  // Caisse
  $('#caisse-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') chercherEtAjouter(e.target.value);
  });
  $('#panier-lignes').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = btn.dataset.id;
    if (btn.dataset.act === 'plus') changerQuantite(id, +1);
    if (btn.dataset.act === 'moins') changerQuantite(id, -1);
    if (btn.dataset.act === 'retirer') retirerLigne(id);
  });
  $('#btn-valider').onclick = validerVente;
  $('#btn-vider').onclick = () => {
    panier = { lignes: [] };
    rendrePanier();
  };

  // Catalogue
  $('#btn-ajouter').onclick = ouvrirFormulaireProduit;
  let tmr;
  $('#cat-search').addEventListener('input', () => {
    clearTimeout(tmr);
    tmr = setTimeout(chargerCatalogue, 200);
  });
  $('#cat-rows').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const tr = btn.closest('tr');
    const id = tr.dataset.id;
    if (btn.dataset.act === 'cart') {
      const produits = await window.api.produits.lister({});
      const p = produits.find((x) => x.id === id);
      if (p) {
        ajouterAuPanier(p);
        activerVue('caisse');
      }
    } else if (btn.dataset.act === 'price') {
      modifierPrix(tr, id);
    } else if (btn.dataset.act === 'remove') {
      const nom = $('td', tr).textContent;
      const ok = await window.api.ui.confirmer(
        t('catalogue.remove'),
        t('catalogue.confirm_remove', { name: nom })
      );
      if (ok) {
        await window.api.produits.retirer(id);
        chargerCatalogue();
      }
    }
  });

  // Ventes
  $('#ventes-date').addEventListener('change', chargerVentes);
  $('#ventes-all').onclick = () => {
    $('#ventes-date').value = '';
    chargerVentes();
  };
  $('#btn-export-csv').onclick = async () => {
    const date = $('#ventes-date').value || null;
    const r = await window.api.exporter.csv({ date });
    if (r.ok) alert(t('common.saved_to', { path: r.filePath }));
  };
  $('#ventes-rows').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-ticket]');
    if (!btn) return;
    const r = await window.api.exporter.ticketPDF(btn.dataset.ticket);
    if (r.ok) alert(t('common.saved_to', { path: r.filePath }));
  });

  // Réglages
  $('#set-langue').onchange = (e) => changerLangue(e.target.value);
  $('#set-theme').onchange = (e) => changerTheme(e.target.value);
}

window.addEventListener('DOMContentLoaded', init);
