/* Annuaire, fiche et agenda. Les données chargées par l’application restent la seule source. */
function createArtists(api) {
  'use strict';
  const {esc, dayAbj, addDays, frDate, frWhen, fmt, sourceLink, who} = api;
  const directory = {q:'', group:'', state:'', liaison:'', id:null, y:0, history:'', limit:10};
  const calendar = {q:'', period:'', status:''};
  const norm = s => String(s || '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const array = x => Array.isArray(x) ? x : [];
  const same = (a,b) => a != null && b != null && String(a) === String(b);
  const byName = (a,b) => a.name.localeCompare(b.name,'fr',{sensitivity:'base'});
  const byDate = (a,b) => String(b || '').localeCompare(String(a || ''));
  const recent = (a,b) => byDate(a.d,b.d) || byDate(a.created_at,b.created_at);
  const accepted = i => ['ok','published'].includes(i.status);
  const pending = i => ['todo','fix'].includes(i.status) && i.comparison_state !== 'déjà en ligne';
  const groupLabel = a => a.grp==='collaboration' ? 'Collaboration' : 'Galerie';
  const count = (n,s,p=s+'s') => n+' '+(n>1?p:s);
  const validDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d||'') && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
  // Anciens relevés Presse : seule la dernière mention complète « média, 3 novembre 2026 »
  // ou une date ISO isolée est exploitable. Une période d’exposition n’est pas une publication.
  function publishedOn(event) {
    if(validDay(event.published_on))return event.published_on;
    if(event.section!=='presse')return null;
    const text=String(event.date_text||'').split(/[,·|]/).pop().trim();
    if(validDay(text))return text;
    const match=norm(text).match(/^(\d{1,2})(?:er)? ([a-z]+) (\d{4})$/);
    if(!match)return null;
    const month=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'].indexOf(match[2])+1;
    const date=[match[3],String(month).padStart(2,'0'),match[1].padStart(2,'0')].join('-');
    return validDay(date)?date:null;
  }
  function link(u,text) {
    const url=api.safeUrl(u);
    if (!url) return '';
    try { const u=new URL(url);if (!u.hostname || u.protocol!=='https:' || u.username || u.password) return ''; } catch { return ''; }
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}<span class="sr"> (nouvel onglet)</span></a>`;
  }
  const go = (i,label) => `<button class="ad-go" data-goitem="${esc(i.id)}" type="button">${esc(label)}<span aria-hidden="true"> →</span></button>`;
  const options = (list,val) => list.map(([k,v]) => `<option value="${esc(k)}"${val===k?' selected':''}>${esc(v)}</option>`).join('');
  const label = (key,name,list,val) => `<label>${esc(name)}<select data-ad-field="${key}">${options(list,val)}</select></label>`;
  const search = (value,caption,hint) => `<label>${caption}<input type="search" autocomplete="off" data-ad-field="q" value="${esc(value)}" placeholder="${hint}"></label>`;
  const isPrivate = i => i.kind==='marche';
  function records() {
    const groups = new Map(), now=dayAbj(), start=addDays(now,-59);
    const index = new Map();
    const artists = array(api.artists).filter(a=>a.active!==false).slice().sort(byName);
    for(const a of artists) {
      const names = [a.name,...array(a.aliases)].filter(Boolean);
      groups.set(String(a.id),{a,items:[],events:[],sources:[],notes:[],names});
      for(const n of names) {
        const key=norm(n);
        if(!key)continue;
        // Une variante commune à deux artistes ne leur attribue pas automatiquement la même page.
        index.set(key,index.has(key) && index.get(key)!==String(a.id) ? null : String(a.id));
      }
    }
    function attach(row,field,ids,names=[]) {
      const keys=array(ids).length ? array(ids).map(String) : array(names).map(n=>index.get(norm(n))).filter(Boolean);
      for(const id of new Set(keys)) groups.get(id)?.[field].push(row);
    }
    for(const i of array(api.items)) if(!i.merged_into) attach(i,'items',i.artist_ids,i.artist_names);
    for(const e of array(api.siteEv)) attach(e,'events',e.artist_ids,e.artists);
    for(const s of array(api.sources)) if(s.artist_id!=null) attach(s,'sources',[s.artist_id]);
    for(const n of array(api.notes)) if(['nouvelle','à préciser'].includes(n.status))attach(n,'notes',n.artist_ids);
    const requests = array(api.requests).filter(r=>r.status!=='close');
    const editions = new Map(array(api.outputs).map(o=>[String(o.id),o]));
    return [...groups.values()].map(g=>{
      g.items.sort(recent);
      g.edition=i=>{
        const out=editions.get(String(i.id));
        if(out?.edition_revision!=null&&i.edition_revision!=null&&!same(out.edition_revision,i.edition_revision))return null;
        return out;
      };
      const ids=new Set(g.items.map(i=>String(i.id)));
      g.requests=requests.filter(r=>ids.has(String(r.item_id)));
      g.work=g.items.filter(pending);
      g.quiet=!g.items.some(i=>i.d>=start && i.d<=now);
      g.review=g.items.filter(i=>{
        if(isPrivate(i)||!accepted(i))return false;
        const out=g.edition(i),cv=array(out?.cvs).find(c=>same(c.artist_id,g.a.id));
        if((cv?.line||cv?.evidence_url)&&!cv?.confirmation?.url)return true;
        if(i.comparison_state==='déjà en ligne')return false;
        if(!out)return Array.isArray(api.outputs)&&i.status!=='published';
        return !!((out.fiche_fr&&!out.fr?.url)||(out.fiche_en&&!out.en?.url)||
          (!out.fiche_fr&&!out.fiche_en&&!out.fr?.url&&!out.en?.url&&!cv?.confirmation?.url));
      });
      g.hay=norm([...g.names,g.a.liaison,g.a.instagram].join(' '));
      return g;
    });
  }

  function directoryResults(groups=records()) {
    const f=directory;
    const visible=groups.filter(g=>{
      if(!g.hay.includes(norm(f.q)) || (f.group&&f.group!==g.a.grp) || (f.liaison&&(g.a.liaison||'')!==f.liaison))return false;
      return !f.state || ({work:g.work.length,requests:g.requests.length,review:g.review.length,
        quiet:g.quiet,nocv:!api.safeUrl(g.a.cv_url),nosource:!g.sources.length,notes:g.notes.length})[f.state];
    });
    const n=visible.length;
    return `<div class="ad-summary"><p role="status">${count(n,'artiste')} sur ${groups.length}</p>
      <button type="button" data-ad-reset>Effacer les filtres</button></div>
      ${n?`<div class="ad-table"><div class="ad-line ad-caption" aria-hidden="true"><span>Artiste et liaison</span><span>Dernier repérage</span><span>Suivi</span><span>CV en ligne</span><span></span></div>
      ${visible.map(({a,items,requests,work,review,quiet,notes})=>{
        const activity=[work.length?work.length+' à trier ou corriger':'',requests.length?count(requests.length,'demande'):'',notes.length?count(notes.length,'note à relire','notes à relire'):'',review.length?review.length+' à rapprocher':''].filter(Boolean);
        return `<button type="button" class="ad-line" data-ad-profile="${esc(a.id)}">
          <span><b>${esc(a.name)}</b><small>${groupLabel(a)}${a.liaison?' · '+esc(a.liaison):''}</small></span>
          <span><span class="ad-mini">Repérage · </span>${items[0]?.d?esc(frDate(items[0].d)):'Aucun sur la période'}${quiet&&items.length?'<small>Aucun depuis 60 jours</small>':''}</span>
          <span class="${activity.length?'ad-active':''}">${activity.join(' · ')||'Aucune action signalée'}</span>
          <span><span class="ad-mini">CV · </span>${api.safeUrl(a.cv_url)?esc(a.cv_maj||'PDF repéré'):'Non repéré'}</span><span class="ad-arr" aria-hidden="true">→</span></button>`;
      }).join('')}</div>`:'<p class="ad-empty">Aucun artiste ne correspond. Essayez une variante du nom ou effacez les filtres.</p>'}
      <p class="ad-small">Les repérages portent sur les informations chargées. Une période sans résultat ne prouve pas que toutes les sources ont été consultées.</p>`;
  }
  function viewArtistes() {
    const groups=records(),g=groups.find(g=>same(g.a.id,directory.id));
    if(g)return profile(g);
    directory.id=null;
    const liaisons=[...new Set(groups.map(g=>g.a.liaison).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
    const filters=[['','Tout le suivi'],['work','À trier ou corriger'],['requests','Vérifications ouvertes'],['review','À rapprocher'],['notes','Notes à relire'],['quiet','Aucun repérage en 60 jours'],['nocv','CV non repéré']];
    if(Array.isArray(api.sources))filters.push(['nosource','Sans source dédiée']);
    return `<section class="artists-module" data-ad-scope="directory" aria-label="Annuaire des artistes">
      <div class="ad-controls">
        ${search(directory.q,'Rechercher','Nom, variante, liaison…')}
        ${label('state','Suivi',filters,directory.state)}
        ${label('group','Groupe',[['','Tous les groupes'],['galerie','Galerie'],['collaboration','Collaborations']],directory.group)}
        ${liaisons.length?label('liaison','Liaison',[['','Toutes les liaisons'],...liaisons.map(v=>[v,v])],directory.liaison):''}
      </div><div data-ad-results>${directoryResults(groups)}</div></section>`;
  }

  // La date de publication, la période de l’exposition et la date du relevé ont des sens différents.
  function publications(events,section) {
    const entries=events.filter(e=>e.section===section).map(e=>({...e,publication:publishedOn(e)}));
    const dated=entries.filter(e=>e.publication).sort((x,y)=>byDate(x.publication,y.publication));
    const undated=entries.filter(e=>!e.publication).sort((x,y)=>byDate(x.seen_at,y.seen_at));
    const sorted=dated.concat(undated);
    const press=section==='presse';
    const title=dated.length ? (press?'Dernier article daté':'Dernière actualité datée') :
      (press?'Dernier article repéré':'Dernière actualité repérée');
    function entry(e) {
      const when=e.publication?(e.published_on?'Publication du '+frDate(e.publication):'Date indiquée dans la mention de presse') :
        'Publication non datée'+(e.seen_at?' · relevé du '+frDate(e.seen_at):'');
      return `<div class="ad-publication">${link(e.url,e.title)||esc(e.title)}<small>${esc(when)}${e.date_text&&e.date_text!==e.published_on?' · '+esc(e.date_text):''}</small></div>`;
    }
    return `<section><h4>${title}</h4>${sorted.length?entry(sorted[0]):'<p class="ad-small">Aucune référence dans le relevé chargé.</p>'}
      ${sorted.length>1?`<details><summary>${count(sorted.length-1,'autre référence','autres références')}${dated.length&&undated.length?' dont '+undated.length+' sans date de publication':''}</summary>${sorted.slice(1).map(entry).join('')}</details>`:''}</section>`;
  }
  function artistLinks(a) {
    const insta=String(a.instagram||'').trim().replace(/^@/,'');
    const ig=/^[a-z0-9_.]+$/i.test(insta)?'https://www.instagram.com/'+insta+'/':insta;
    return [link(a.page_fr,'Galerie FR'),link(a.page_en,'Galerie EN'),link(a.website,'Site de l’artiste'),link(ig,'Instagram')].filter(Boolean).join('');
  }
  function editionStatus(i,g) {
    if(isPrivate(i)||!accepted(i))return '';
    if(!Array.isArray(api.outputs))return '<p class="ad-small">Suivi éditorial indisponible pour le moment.</p>';
    const out=g.edition(i);
    const cv=array(out?.cvs).find(c=>same(c.artist_id,g.a.id));
    const status=(confirmation,ready)=>{
      if(link(confirmation?.url,'Publication confirmée'))return link(confirmation.url,'Publication confirmée')+
       (confirmation.confirmed_at?' · '+esc(frDate(confirmation.confirmed_at)):'');
      return ready?'À relire':out?.edition_started_at?'Préparation commencée':'En attente de préparation';
    };
    const lines=[];
    if(out) {
      for(const key of ['fr','en']) lines.push(`<li><b>Site ${key.toUpperCase()}</b> ${status(out[key],out['fiche_'+key])}</li>`);
      const confirmed=link(cv?.confirmation?.url,'Publication confirmée');
      const evidence=link(cv?.evidence_url,'Présence à vérifier');
      lines.push(`<li><b>CV de ${esc(g.a.name)}</b> ${confirmed?status(cv.confirmation):evidence||(cv?.line?'Ligne à relire':cv?.checked_at?'Examiné, aucune ligne proposée':'À rapprocher')}
        ${cv?.section?' · '+esc(cv.section):''}${cv?.checked_at?' · vérification du '+esc(frDate(cv.checked_at)):''}
        ${cv?.document_url&&!evidence?' · '+link(cv.document_url,'Document examiné'):''}${cv?.document_date?' · '+esc(cv.document_date):''}
        ${cv?.line&&!confirmed&&!evidence?`<p>${esc(cv.line)}</p>`:''}</li>`);
    }
    if(!lines.length)return g.review.includes(i)?'<p class="ad-small">À rapprocher des publications de la galerie.</p>':'';
    return `<ul class="ad-dest">${lines.join('')}</ul>`;
  }
  function history(g) {
    const filtered=g.items.filter(i=>!directory.history || ({
      work:pending(i),ok:accepted(i)&&!isPrivate(i),review:g.review.includes(i),
      private:isPrivate(i),online:i.comparison_state==='déjà en ligne'
    })[directory.history]);
    return `<p class="ad-small" role="status">${count(filtered.length,'information')} sur la période chargée, par date de repérage.</p>
      ${filtered.slice(0,directory.limit).map(i=>{
        const other=array(i.artist_names).filter(n=>!g.names.includes(n));
        const meta=[api.kind[i.kind],isPrivate(i)?'Interne':null,api.statuses[i.status],i.comparison_state==='déjà en ligne'?'Déjà en ligne':null];
        return `<article class="ad-story"><div class="ad-kicker">${esc(frDate(i.d))} · ${esc(meta.filter(Boolean).join(' · '))}</div>
          <h4>${go(i,i.title)}</h4>
          ${other.length?`<p class="ad-small">Avec ${esc(other.join(', '))}</p>`:''}
          ${api.whereOf(i)?`<p>${esc(api.whereOf(i))}</p>`:''}
          <div class="ad-links">${sourceLink(i)}${link(i.site_match_url,'Voir sur le site')}</div>
          ${editionStatus(i,g)}
        </article>`;
      }).join('')}
      ${filtered.length>directory.limit?`<button class="button" type="button" data-ad-more>Afficher les ${Math.min(10,filtered.length-directory.limit)} suivantes</button>`:''}`;
  }
  function profile(g) {
    const {a,requests,sources,notes}=g;
    const checks=requests.map(r=>{
      const item=g.items.find(i=>same(i.id,r.item_id));
      return `<div class="ad-check"><b>${r.status==='répondue'?'Réponse à relire':'En attente'} · ${esc(who(r.assigned_to))}</b><p>${esc(r.question)}</p>
        ${r.reply?`<p>${esc(r.reply)} ${link(r.reply_url,'Voir la preuve')}</p>`:''}${go(item,item.title)}</div>`;
    }).join('');
    const cvLink=link(a.cv_url,'Ouvrir le CV en ligne');
    const contacts=array(api.team).filter(m=>a.liaison && (norm(m.name)===norm(a.liaison)||String(m.email||'').toLowerCase()===a.liaison.toLowerCase()));
    const address=contacts.length===1?contacts[0].email:'';
    const contact=address && /^[^\s@?<>]+@[^\s@?<>]+$/.test(address)?
      `<a href="mailto:${esc(encodeURIComponent(address).replace('%40','@'))}">Écrire à ${esc(contacts[0].name||a.liaison)}</a>`:'';

    return `<section class="artists-module" data-ad-scope="profile">
      <button class="ad-back" type="button" data-ad-back><span aria-hidden="true">←</span> Annuaire</button>
      <div class="ad-head"><div><p class="ad-kicker">${groupLabel(a)}${a.liaison?' · Liaison avec '+esc(a.liaison):''}</p>
      <h2 tabindex="-1" data-ad-title>${esc(a.name)}</h2>
      ${array(a.aliases).length?`<p class="ad-small">Variantes · ${esc(a.aliases.join(' · '))}</p>`:''}</div>
      <div class="ad-links">${artistLinks(a)}${contact}</div></div>
      <div class="ad-jump"><button type="button" data-ad-jump="timeline">Chronologie</button><button type="button" data-ad-jump="documents">CV et publications</button><button type="button" data-ad-jump="coverage">Couverture</button></div>
      <div class="ad-profile">
        <div class="ad-timeline" tabindex="-1" data-ad-target="timeline">
          ${checks?`<h3>Vérifications · ${requests.length}</h3>${checks}`:''}
          ${notes.length?`<details><summary>${count(notes.length,'note à relire','notes à relire')}</summary>${notes.map(n=>`<p class="ad-check">${esc(n.text)}<small>${esc(who(n.author))} · ${esc(frWhen(n.created_at))}</small></p>`).join('')}</details>`:''}
          <div class="ad-heading"><h3>Chronologie</h3>
            <select aria-label="Filtrer la chronologie" data-ad-field="history">${options([['','Tout l’historique'],['work','À trier ou corriger'],['ok','Faits validés hors marché'],['review','À rapprocher'],['online','Déjà en ligne'],['private','Marché interne']],directory.history)}</select>
          </div><div data-ad-results>${history(g)}</div>
        </div>
        <aside class="ad-aside" aria-label="Documents et couverture">
          <section tabindex="-1" data-ad-target="documents"><h3>CV</h3>${cvLink||'<p>PDF non repéré dans le relevé.</p>'}
          <p class="ad-small">${esc([a.cv_maj?'Document daté de '+a.cv_maj:'',a.cv_verifie_le?'Vérifié le '+frDate(a.cv_verifie_le):''].filter(Boolean).join(' · '))}</p>
          <p class="ad-small">Le suivi des lignes de CV est propre à chaque artiste.</p></section>
          <section><h3>Sur le site de la galerie</h3>${publications(g.events,'actualites')}${publications(g.events,'presse')}</section>
          <section tabindex="-1" data-ad-target="coverage"><h3>Couverture</h3><p>${g.quiet?'Aucun repérage sur les 60 derniers jours.':count(g.items.filter(i=>i.d>=addDays(dayAbj(),-59)&&i.d<=dayAbj()).length,'repérage')+' en 60 jours.'}</p>
          ${sources.map(s=>`<div class="ad-source">${link(s.url,s.name)||esc(s.name)}<small>${esc([s.status,s.frequency,s.last_ok_at?'Dernière lecture réussie le '+frWhen(s.last_ok_at):'Lecture non confirmée'].filter(Boolean).join(' · '))}</small>${s.last_error?'<small class="ad-attn">'+esc(s.last_error)+'</small>':''}</div>`).join('')||
            `<p class="ad-small">${Array.isArray(api.sources)?'Aucune source dédiée dans le relevé chargé.':'Liste des sources dédiées indisponible.'}</p>`}
          </section>
        </aside>
      </div></section>`;
  }

  function agendaResults() {
    const today=dayAbj(), horizon=addDays(today,120), soon=addDays(today,14);
    const artists=new Map(array(api.artists).map(a=>[String(a.id),[a.name,...array(a.aliases)]]));
    const rows=[];
    for(const i of array(api.items)) {
      if(i.merged_into||i.status==='no'||!['expo_institution','expo_galerie','foire','prix_residence'].includes(i.kind))continue;
      if(calendar.status==='ok'&&!accepted(i))continue;
      if(calendar.status==='work'&&!pending(i))continue;
      const names=array(i.artist_ids).flatMap(id=>artists.get(String(id))||[]);
      if(!norm([...names,...array(i.artist_names),i.title,i.venue,i.city,i.country].join(' ')).includes(norm(calendar.q)))continue;
      const s=validDay(i.start_date)?i.start_date:null, e=validDay(i.end_date)?i.end_date:null;
      const invalid=s&&e&&s>e;
      if(!invalid&&((e&&e<today)||(s&&s>horizon)||(!s&&e&&e>horizon)))continue;
      const open=!invalid&&s&&s<=today&&e&&e>=today;
      const future=!invalid&&s&&s>today;
      const closing=!invalid&&e&&e<=soon;
      const uncertain=invalid||(!e&&(!s||s<=today))||(!s&&e);
      if(calendar.period&&!({open,future,closing,uncertain}[calendar.period]))continue;
      // L’absence d’une fin ne permet pas de conclure que l’exposition est encore en cours.
      const date=invalid?null:future?s:e;
      let action=invalid?'Dates incohérentes':future?'Début':open?'Fin':e?'Fin annoncée':s?'Fin inconnue':'Dates à préciser';
      if(s&&e&&s===e)action='Le';
      rows.push({i,date,action,closing,open,uncertain,s,e});
    }
    rows.sort((a,b)=>byDate(b.date||'9999',a.date||'9999')||a.i.title.localeCompare(b.i.title,'fr'));
    const main=calendar.period==='uncertain'?rows:rows.filter(r=>r.date);
    const unknown=rows.length-main.length;
    let prev='';
    const entries=main.map(({i,date,action,closing,open,s,e})=>{
      const key=date?date.slice(0,7):'unknown';
      const month=key===prev?'':`<h2 class="ad-month">${date?esc(fmt(date,{month:'long',year:'numeric'})):'Sans échéance précise'}</h2>`;
      prev=key;
      const range=s&&e&&s!==e?frDate(s)+' – '+frDate(e):s&&!e?'Début le '+frDate(s)+' · fin non précisée':
        e&&!s?'Début non précisé':(!s&&!e?i.dates_text:'');
      const place=[i.venue,i.city,i.country].filter(Boolean).join(', ');
      return `${month}<article class="ad-event">
        <div class="ad-when${closing?' ad-attn':''}">${esc(action)}${date?` <strong>${esc(api.frShort(date))}</strong>`:''}</div>
        <div><p class="ad-kicker">${esc([api.kind[i.kind],api.statuses[i.status],open?'En cours':''].filter(Boolean).join(' · '))}</p>
          <h3>${esc(array(i.artist_names).join(', ')||'Artiste non identifié')}</h3>${go(i,i.title)}
          <p class="ad-small">${esc([place,range].filter(Boolean).join(' · '))}</p></div>
        <div class="ad-links">${sourceLink(i)}</div></article>`;
    }).join('');
    return `<div class="ad-summary"><p role="status">${count(main.length,'événement')} · jusqu’au ${esc(frDate(horizon))}</p><button type="button" data-ad-reset>Effacer les filtres</button></div>
      ${unknown?`<button type="button" class="ad-back" data-ad-uncertain>${count(unknown,'autre événement sans échéance précise','autres événements sans échéance précise')} →</button>`:''}
      ${entries||'<p class="ad-empty">Aucun événement ne correspond à cette sélection.</p>'}`;
  }
  function viewAgenda() {
    return `<section class="artists-module" data-ad-scope="agenda" aria-label="Agenda des artistes">
      <div class="ad-controls">
        ${search(calendar.q,'Rechercher','Artiste, exposition, lieu…')}
        ${label('period','Période',[['','Toutes les échéances'],['open','En cours'],['future','Ouvertures à venir'],['closing','Fin dans les 14 jours'],['uncertain','Dates à préciser']],calendar.period)}
        ${label('status','Décision',[['','Toutes les décisions'],['ok','Validées'],['work','À trier ou corriger']],calendar.status)}
      </div><div data-ad-results>${agendaResults()}</div></section>`;
  }

  // Le filtrage ne remplace jamais le contrôle en cours de saisie.
  function refresh(root,scope) {
    const area=root.querySelector('[data-ad-results]');
    if(scope==='directory')area.innerHTML=directoryResults();
    else if(scope==='agenda')area.innerHTML=agendaResults();
    else {
      const g=records().find(row=>same(row.a.id,directory.id));
      if(g)area.innerHTML=history(g);
    }
  }
  function filter(e) {
    const field=e.target.dataset.adField;
    if(!field || (e.type==='input')!==(field==='q') || e.isComposing)return;
    const root=e.target.closest('[data-ad-scope]');
    if(!root)return;
    const scope=root.dataset.adScope;
    const state=scope==='agenda'?calendar:directory;
    state[field]=e.target.value;
    if(scope==='profile')directory.limit=10;
    refresh(root,scope);
  }
  document.addEventListener('input',filter);
  document.addEventListener('change',filter);
  document.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    const root=btn?.closest('[data-ad-scope]');
    if(!root)return;
    const d=btn.dataset, scope=root.dataset.adScope;
    if(d.adJump) {
      const target=root.querySelector('[data-ad-target="'+d.adJump+'"]');
      target?.focus({preventScroll:true});
      target?.scrollIntoView({block:'start'});
    } else if(d.adProfile) {
      directory.id=d.adProfile;
      directory.limit=10;
      directory.y=window.scrollY;
      directory.history='';
      api.render();
      const title=document.querySelector('[data-ad-title]');
      title?.focus({preventScroll:true});
      window.scrollTo(0,0);
    } else if('adBack' in d) {
      const id=directory.id;
      directory.id=null;
      api.render();
      const el=[...document.querySelectorAll('[data-ad-profile]')].find(b=>same(b.dataset.adProfile,id));
      el?.focus({preventScroll:true});
      window.scrollTo(0,directory.y);
    } else if('adMore' in d) {
      const prev=directory.limit;
      directory.limit+=10;
      refresh(root,scope);
      root.querySelectorAll('.ad-story .ad-go')[prev]?.focus();
    } else if('adReset' in d||'adUncertain' in d) {
      const state=scope==='agenda'?calendar:directory;
      for(const control of root.querySelectorAll('[data-ad-field]')) {
        const k=control.dataset.adField;
        if('adReset' in d)state[k]='';
        else if(k==='period')state[k]='uncertain';
        control.value=state[k];
      }
      refresh(root,scope);
      root.querySelector('input,select')?.focus({preventScroll:true});
    }
  });
  return {viewArtistes,viewAgenda};
}
