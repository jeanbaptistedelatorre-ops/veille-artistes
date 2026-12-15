/* Édition. La confirmation documente le travail humain, sans écriture dans Artlogic. */
function createEdition(api) {
  'use strict';
  const {sb,esc,canDecide,copyText,frWhen,who,live,alertDlg}=api;
  const warn='Cette version a changé. Actualisez la vue et relisez la nouvelle version.';
  const isPublic=x=>x&&x.kind!=='marche'&&!x.merged_into;
  let serial=0;
  async function outputs(){
    const r=await sb.rpc('edition_site');
    if(r.error)throw r.error;
    if(!Array.isArray(r.data))throw new Error('Impossible de vérifier les éditions.');
    return r.data.filter(isPublic);
  }
  async function copyNewsletter(cur,key,button){
    const field=key==='dos'?'dossier':key==='drf'?'draft':null;
    try{
      if(!cur||!field||!cur[field]||cur.prepared_revision==null||cur.prepared_revision!==cur.edition_revision||
         cur.status==='envoyée'||(field==='draft'&&!cur.want_draft))throw new Error(warn);
      const note=document.querySelector('#nlNote'),draft=document.querySelector('#nlDraft');
      if((note&&note.value!==(cur.editor_note||''))||(draft&&draft.checked!==!!cur.want_draft))throw new Error(warn);
      button.disabled=true;
      const r=await sb.rpc('edition_newsletter',{p_newsletter:String(cur.id),p_revision:cur.edition_revision});
      if(r.error)throw r.error;
      if(!r.data?.[field]||r.data[field]!==cur[field]||!button.isConnected)throw new Error(warn);
      await copyText(r.data[field],button);
    }catch(e){alertDlg('Copie suspendue',e.message||warn)}
    finally{button.disabled=false}
  }
  const link=(url,label)=>{
    try{
      const u=new URL(url);
      if(u.protocol==='https:'&&!u.username&&!u.password)return `<a href="${esc(u.href)}" rel="noopener noreferrer" target="_blank">${esc(label)}<span class="sr"> (nouvel onglet)</span></a>`;
    }catch{}
    return '';
  };
  const cvText=c=>[c.section,c.line].filter(Boolean).join('\n');
  const published=p=>p?`<div class="ed-proof">${link(p.url,'Mise en ligne confirmée')} · ${esc(who(p.confirmed_by))} · ${esc(frWhen(p.confirmed_at))}</div>`:'';
  function viewFiches(){
    return `<section class="ed-intro"><p>Les textes sont à relire avant de les reporter dans Artlogic. Copier ne publie rien. Chaque confirmation concerne une seule langue ou le CV d’un seul artiste.</p>
      <button class="link" type="button" id="edReload">Actualiser les fiches</button></section>
      <div id="fichesList" aria-busy="true"><p role="status">Vérification des éditions…</p></div>`;
  }
  function destination(i,k,c,duplicate){
    const cv=k==='cv',title=cv?'CV · '+c.name:k==='fr'?'Français':'Anglais';
    const p=cv?c.confirmation:i[k],text=cv?cvText(c):i['fiche_'+k]||'';
    const hasText=!!(cv?c.line?.trim():text.trim());
    const evidence=cv&&c.evidence_url;
    const canCopy=hasText&&!duplicate&&!evidence&&!(cv&&p);
    const d=i.id+'-'+k+'-'+(c?.artist_id||0);
    const state=p?'Confirmée':evidence?'Présence signalée · à vérifier':duplicate?'Ligne similaire · à rapprocher':hasText?'À relire':
      cv&&c.checked_at?'Examiné · aucune ligne proposée':i.edition_started_at?'Préparation commencée':'En attente de préparation';
    return `<section class="ed-dest" data-dest="${esc(d)}">
      <h4>${esc(title)}</h4><span class="muted">${esc(state)}</span>
      ${cv?`<div>${link(c.cv_url,'Voir le CV référencé')||'PDF non référencé'}${c.cv_maj?' · '+esc(c.cv_maj):''}</div>`:''}
      ${cv&&c.checked_at?`<p class="muted">Examen du ${esc(frWhen(c.checked_at))}${c.section?' · '+esc(c.section):''} ${link(c.document_url,'Document examiné')}</p>`:''}
      ${evidence&&!p?'<p>La ligne a été repérée dans le PDF. Contrôlez le document avant de confirmer sa présence.</p>':''}
      ${duplicate&&!p?'<p>Cette ligne existe aussi pour cet artiste dans une autre fiche. Vérifiez les sources avant tout ajout.</p>':''}
      ${published(p)}
      ${hasText&&!duplicate?`<div class="copybox" lang="${k==='en'?'en':'fr'}">${esc(text)}</div>`:''}
      ${canCopy?`<button class="button" type="button" data-ed-copy>Copier ${cv?'la ligne':k==='fr'?'le français':'l’anglais'}</button>`:''}
      ${canDecide()&&(cv||hasText||p)?`<details><summary>${p?'Gérer la confirmation':cv?'Confirmer la présence dans le CV':'Confirmer la mise en ligne'}</summary>
        <form data-ed-form><label>URL vérifiée · ${esc(title)}<input name="url" type="url" placeholder="https://…" required pattern="https://.+" value="${esc(p?.url||'')}"></label>
        <label class="chk"><input type="checkbox" required> J’ai vérifié ${cv?'cette ligne dans le CV de cet artiste':'cette version sur le site'}.</label>
        <button class="button dark" type="submit">Enregistrer la confirmation</button>
        ${p?'<button type="button" data-ed-revoke class="link">Retirer la confirmation</button>':''}</form></details>`:''}
      </section>`;
  }
  function renderList(el,rows){
    if(!rows.length){el.innerHTML='<p>Aucun fait validé à préparer pour le moment.</p>';return}
    const lines=new Map(),key=c=>c.artist_id+'|'+c.line.trim().replace(/\s+/g,' ').toLowerCase();
    rows.forEach(i=>i.cvs.forEach(c=>{if(c.line?.trim())lines.set(key(c),(lines.get(key(c))||0)+1)}));
    const started=rows.filter(i=>i.edition_started_at).length;
    const ready=rows.filter(i=>i.fiche_fr||i.fiche_en||i.cvs.some(c=>c.line)).length;
    el.innerHTML=`<div class="ed-summary"><b>${rows.length} ${rows.length>1?'faits validés':'fait validé'}</b><span>${ready} avec une proposition</span><span>${started?started+' avec un début de préparation daté':''}</span></div>`+
      rows.map(i=>`<article class="card ed-card" tabindex="-1" data-ed-id="${i.id}"><div class="meta"><span class="who">${esc((i.artist_names||[]).join(', '))}</span>
      <span>Révision ${esc(i.edition_revision??1)}</span></div><h3>${esc(i.title)}</h3>
      <div>${link(i.url,'Consulter la source')||'Source à vérifier'} ${i.edition_started_at?' · Préparation commencée le '+esc(frWhen(i.edition_started_at)):''}</div>
      ${i.kind==='presse'||i.kind==='expo_galerie'||i.kind==='expo_passee'?'<p class="muted">Un relais en Actualités reste un choix éditorial.</p>':''}
      <div class="ed-grid">${destination(i,'fr')}${destination(i,'en')}</div>
      <div class="ed-grid">${i.cvs.map(c=>destination(i,'cv',c,c.line?.trim()&&lines.get(key(c))>1)).join('')||'<p>Artiste à identifier avant le rapprochement du CV.</p>'}</div></article>`).join('');
    function context(target,list=rows){
      const [id,k,a]=target.closest('[data-dest]').dataset.dest.split('-');
      const i=list.find(x=>String(x.id)===id),c=i?.cvs.find(x=>String(x.artist_id)===a);
      if(!i||(k==='cv'&&!c))throw new Error(warn);
      return {i,c,k,p:c?c.confirmation:i[k],text:c?cvText(c):i['fiche_'+k]||''};
    }
    async function confirm(target,url){
      const {i,k,c,p,text}=context(target);
      target.disabled=true;
      try{
        const r=await sb.rpc('edition_confirm',{p_item:i.id,p_revision:i.edition_revision,p_destination:k,p_artist:c?.artist_id||null,
          p_text:text,p_previous:p?.id||null,p_url:url});
        if(r.error)throw r.error;
        live(url?'Confirmation enregistrée.':'Confirmation retirée.');
        await api.confirmed?.();if(el.isConnected)await refreshFiches();
      }catch(e){alertDlg('Enregistrement impossible',e.message||warn)}
      finally{target.disabled=false}
    }
    el.onsubmit=e=>{
      if(!e.target.matches('[data-ed-form]'))return;
      e.preventDefault();
      const submit=e.target.querySelector('[type=submit]');
      if(!submit.disabled)confirm(submit,e.target.elements.url.value.trim());
    };
    el.onclick=async e=>{
      const b=e.target.closest('[data-ed-copy],[data-ed-revoke]');
      if(!b||b.disabled)return;
      if(b.hasAttribute('data-ed-revoke')){
        if(!b.dataset.armed){b.dataset.armed='1';b.textContent='Confirmer le retrait de la mention';return}
        return confirm(b,null);
      }
      b.disabled=true;
      try{
        const old=context(b),fresh=context(b,await outputs());
        if(!b.isConnected||old.i.edition_revision!==fresh.i.edition_revision||!fresh.text||fresh.text!==old.text||
          (fresh.c&&(fresh.c.evidence_url||fresh.p)))throw new Error(warn);
        await copyText(fresh.text,b);
      }catch(e){alertDlg('Copie suspendue',e.message||warn)}
      finally{b.disabled=false}
    };
  }
  async function refreshFiches(){
    const el=document.querySelector('#fichesList');
    if(!el)return;
    const id=++serial;
    document.querySelector('#edReload').onclick=refreshFiches;
    el.setAttribute('aria-busy','true');
    try{
      const rows=await outputs();
      if(id===serial&&el.isConnected){api.onSync?.(rows);renderList(el,rows)}
    }catch(e){if(id===serial&&el.isConnected)el.innerHTML='<p class="err" role="alert">'+esc(e.message||'Lecture impossible. Réessayez.')+'</p>'}
    finally{if(id===serial)el.setAttribute('aria-busy','false')}
  }
  return {viewFiches,refreshFiches,outputs,copyNewsletter};
}
