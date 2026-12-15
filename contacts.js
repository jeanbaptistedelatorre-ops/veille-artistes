/* Contacts presse : journalistes, critiques et commissaires qui ont écrit sur les artistes.
   Aucune donnée de personne dans ce fichier : tout est lu dans la base, réservée à l'équipe. */
function createContacts(api) {
  'use strict';
  const {sb, esc, canDecide, live, dlg, closeDlg, frDate} = api;
  const ROLES = [['journaliste','Journaliste'],['critique','Critique'],['commissaire','Commissaire'],['influenceur','Influenceur'],['autre','Autre']];
  const STATUS = [['à qualifier','À qualifier'],['à contacter','À contacter'],['contacté','Contacté'],['en relation','En relation'],['à éviter','À éviter']];
  const st = {q:'', artist:'', status:'', origin:'', limit:40};
  let rows = null, error = '';
  const norm = s => String(s || '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  const artistName = id => (api.artists.find(a => a.id == id) || {}).name || '';
  const link = (u, t) => { const s = api.safeUrl(u); return s ? `<a href="${esc(s)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>` : ''; };
  const opts = (list, val, first) => (first ? `<option value="">${esc(first)}</option>` : '') + list.map(([k, v]) => `<option value="${esc(k)}"${String(val) === String(k) ? ' selected' : ''}>${esc(v)}</option>`).join('');
  const age = d => d ? (Date.now() - Date.parse(d)) / 864e5 : 9999;

  function score(c) {
    let s = Math.min(c.n_articles || 0, 6) * 2 + Math.max(0, 8 - age(c.last_article) / 90);
    if (st.artist) s += (c.artist_ids || []).includes(+st.artist) ? 20 : 0;
    if (c.status === 'en relation') s += 3;
    if (c.status === 'à éviter') s -= 50;
    return s;
  }
  function visible() {
    const q = norm(st.q);
    return (rows || []).filter(c => {
      if (st.status && c.status !== st.status) return false;
      if (st.origin === 'suggestion' && c.origin !== 'suggestion de Claude') return false;
      if (st.origin === 'presse' && c.origin === 'suggestion de Claude') return false;
      if (st.artist && !(c.artist_ids || []).includes(+st.artist) && c.origin !== 'suggestion de Claude') return false;
      if (q && !norm([c.name, ...(c.medias || []), ...(c.artist_ids || []).map(artistName), c.note, c.last_title].join(' ')).includes(q)) return false;
      return true;
    }).sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name, 'fr'));
  }
  function card(c) {
    const arts = (c.artist_ids || []).map(artistName).filter(Boolean);
    const sugg = c.origin === 'suggestion de Claude';
    return `<article class="refrow ct-row${c.status === 'à éviter' ? ' off' : ''}"><div>
      <b>${esc(c.name)}</b>
      <span class="meta"><span class="tag">${esc((ROLES.find(r => r[0] === c.role) || ['', c.role])[1])}</span><span class="tag${c.status === 'à contacter' ? ' warn' : ''}">${esc((STATUS.find(s => s[0] === c.status) || ['', c.status])[1])}</span>${sugg ? '<span class="tag">Suggestion de Claude</span>' : ''}${(c.medias || []).length ? `<span>${esc(c.medias.join(' · '))}</span>` : ''}</span>
      ${arts.length ? `<span class="meta">A écrit sur : ${esc(arts.join(', '))}</span>` : ''}
      ${c.last_article || c.last_title ? `<span class="meta">${c.n_articles > 1 ? esc(c.n_articles + ' articles') + ' · ' : ''}Dernier${c.last_article ? ' le ' + esc(frDate(c.last_article)) : ''} : ${link(c.last_url, c.last_title || 'article') || esc(c.last_title || '')}</span>` : ''}
      ${sugg && c.suggested_reason ? `<span class="meta">Pourquoi : ${esc(c.suggested_reason)}</span>` : ''}
      ${c.contact_public ? `<span class="meta">Contact public : ${/^https:\/\//.test(c.contact_public) ? link(c.contact_public, c.contact_public.replace(/^https:\/\/(www\.)?/, '')) : esc(c.contact_public)}</span>` : ''}
      ${c.note ? `<span class="meta">Note : ${esc(c.note)}</span>` : ''}
    </div>${canDecide() ? `<button class="link" data-ct-edit="${c.id}">Modifier</button>` : ''}</article>`;
  }
  function body() {
    if (error) return `<p class="err">${esc(error)}</p>`;
    if (!rows) return '<p class="muted">Chargement…</p>';
    const l = visible(), shown = l.slice(0, st.limit);
    const n = s => rows.filter(c => c.status === s).length;
    return `<p class="muted">${rows.length} personnes · ${n('à contacter')} à contacter · ${n('en relation')} en relation · ${rows.filter(c => c.origin === 'suggestion de Claude').length} suggestions de Claude</p>
      ${st.artist ? `<p class="muted">Pour ${esc(artistName(st.artist))} : d’abord celles et ceux qui ont déjà écrit sur l’artiste, puis les suggestions.</p>` : ''}
      ${shown.map(card).join('') || '<p class="muted">Personne ne correspond à ces critères.</p>'}
      ${l.length > shown.length ? `<div class="actions"><button class="button" data-ct-more>Voir ${Math.min(40, l.length - shown.length)} de plus (${l.length} au total)</button></div>` : ''}`;
  }
  function viewContacts() {
    return `<p class="muted">Les personnes qui ont déjà écrit sur les artistes de la galerie, tirées de la revue de presse du site et de la veille, plus les suggestions de Claude. Choisissez un artiste pour savoir qui contacter en premier. Coordonnées professionnelles et publiques seulement.</p>
    <form class="refbar ct-bar" id="ctFilters" novalidate>
      <label class="grow">Rechercher<input id="ctQ" type="search" placeholder="Nom, média, artiste" value="${esc(st.q)}"></label>
      <label>Pour quel artiste<select id="ctArtist">${opts(api.artists.map(a => [a.id, a.name]), st.artist, 'Tous les artistes')}</select></label>
      <label>Suivi<select id="ctStatus">${opts(STATUS, st.status, 'Tous')}</select></label>
      <label>Origine<select id="ctOrigin">${opts([['presse', 'Revue de presse et veille'], ['suggestion', 'Suggestions de Claude']], st.origin, 'Toutes')}</select></label>
      ${canDecide() ? '<button class="button dark" type="button" data-ct-edit="new">Ajouter</button>' : ''}
    </form><div id="ctList">${body()}</div>`;
  }
  const redraw = () => { const el = document.getElementById('ctList'); if (el) el.innerHTML = body(); };
  async function refreshContacts() {
    const r = await sb.from('contacts').select('*').order('last_article', {ascending: false, nullsFirst: false}).limit(2000);
    error = r.error ? 'Contacts indisponibles : ' + r.error.message : ''; rows = r.data || [];
    redraw();
  }
  function edit(id) {
    const c = id === 'new' ? {status: 'à contacter', role: 'journaliste'} : (rows || []).find(x => x.id == id);
    if (!c) return;
    const nw = id === 'new';
    dlg(`<form id="ctForm" data-id="${nw ? '' : c.id}" novalidate><h2 id="dlgTitle">${nw ? 'Nouveau contact' : esc(c.name)}</h2>
      ${nw ? `<label>Nom<input name="name" required></label><label>Médias<input name="medias" placeholder="séparés par des virgules"></label>
      <fieldset class="pick"><legend>Artistes couverts</legend>${api.artists.map(a => `<label class="chk"><input type="checkbox" name="artist_ids" value="${a.id}"> ${esc(a.name)}</label>`).join('')}</fieldset>` : ''}
      <div class="two"><label>Rôle<select name="role">${opts(ROLES, c.role)}</select></label><label>Suivi<select name="status">${opts(STATUS, c.status)}</select></label></div>
      <label>Contact professionnel public<input name="contact_public" placeholder="page auteur, adresse de la rédaction…" value="${esc(c.contact_public)}"></label>
      <label>Note<textarea name="note" placeholder="ex. contacté le 3 mars pour l’expo de …">${esc(c.note)}</textarea></label>
      <p class="muted">Seulement des coordonnées professionnelles rendues publiques par la personne ou son média.</p>
      <p class="err" id="ctErr" role="alert"></p>
      <div class="actions btns"><button class="button dark" type="submit">Enregistrer</button><button class="button" type="button" data-act="close">Annuler</button></div></form>`);
  }
  async function save(f) {
    const fd = new FormData(f), p = {};
    for (const [k, v] of fd.entries()) { if (k === 'artist_ids') (p.artist_ids = p.artist_ids || []).push(+v); else p[k] = v; }
    if (f.dataset.id) p.id = +f.dataset.id;
    else { if (!String(p.name || '').trim()) { f.querySelector('#ctErr').textContent = 'Le nom est obligatoire.'; return; }
      p.medias = String(p.medias || '').split(',').map(s => s.trim()).filter(Boolean); }
    const b = f.querySelector('[type=submit]'); b.disabled = true;
    const r = await sb.rpc('save_contact', {p}); b.disabled = false;
    if (r.error) { f.querySelector('#ctErr').textContent = 'Non enregistré : ' + r.error.message; return; }
    closeDlg(); live('Contact enregistré'); await refreshContacts();
  }
  document.addEventListener('input', e => {
    if (e.target.id === 'ctQ') { st.q = e.target.value; st.limit = 40; redraw(); }
  });
  document.addEventListener('change', e => {
    const k = {ctArtist: 'artist', ctStatus: 'status', ctOrigin: 'origin'}[e.target.id];
    if (k) { st[k] = e.target.value; st.limit = 40; redraw(); }
  });
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-ct-edit],[data-ct-more]');
    if (!t) return;
    if (t.dataset.ctEdit) edit(t.dataset.ctEdit);
    else { st.limit += 40; redraw(); }
  });
  document.addEventListener('submit', e => {
    if (e.target.id === 'ctFilters') e.preventDefault();
    if (e.target.id === 'ctForm') { e.preventDefault(); save(e.target); }
  });
  return {viewContacts, refreshContacts};
}
