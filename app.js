'use strict';
{
/* ===== Outils ===== */
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const icons={
history:'<path d="M3 11a9 9 0 1 1 2.8 7.5M3 5v6h6M12 7v5l3 2"/>',
keys:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5.5 9h.2m4.1 0h.2m4 0h.2m4 0h.2M5.5 12h.2m4.1 0h.2m4 0h.2m4 0h.2M8 15.4h8"/>',
down:'<path d="m6 9 6 6 6-6"/>',filter:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
box:'<rect x="3" y="3" width="18" height="18" rx="1"/><path d="m7 12 3 3 7-7"/>',check:'<path d="m4 12 5 5L20 6"/>',
pen:'<path d="M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/>',x:'<path d="m5 5 14 14M5 19 19 5"/>',
verify:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',question:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 2.8c-1 .5-1 1-1 1.7M12 17v-.3"/>',
arrow:'<path d="M5 19 19 5M6 5h13v13"/>',more:'<circle cx="12" cy="12" r="9"/><path d="M12 16v-5M12 7.5V8"/>',
next:'<path d="M3 12h18m-7-7 7 7-7 7"/>',eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',plus:'<path d="M12 5v14M5 12h14"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'};
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+icons[n]+'</svg>';
$$('[data-icon]').forEach(n=>{n.innerHTML=icon(n.dataset.icon);n.style.lineHeight='0'});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>{try{const x=new URL(u);return x.protocol==='https:'&&x.hostname&&!x.username&&!x.password?u:''}catch{return ''}};
const uuid=()=>crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));
const TZ='Africa/Abidjan';
const dayAbj=(d=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:TZ}).format(d);
const addDays=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const fmt=(s,o)=>s?new Intl.DateTimeFormat('fr-FR',Object.assign({timeZone:'UTC'},o)).format(new Date(String(s).slice(0,10)+'T12:00:00Z')):'';
const frDate=s=>fmt(s,{day:'numeric',month:'long',year:'numeric'});
const frShort=s=>fmt(s,{day:'numeric',month:'short'});
const frLong=s=>fmt(s,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const frWhen=s=>s?new Intl.DateTimeFormat('fr-FR',{timeZone:TZ,day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(s)):'';
const who=e=>{if(!e)return '';if(String(e).toLowerCase()==='claude')return 'Claude';const m=team.find(t=>t.email===String(e).toLowerCase());return m?m.name:String(e).split('@')[0]};
const live=t=>{$('#live').textContent='';setTimeout(()=>$('#live').textContent=t,30)};
const KIND={expo_institution:'Exposition',expo_galerie:'Autre galerie',foire:'Foire',prix_residence:'Prix ou résidence',presse:'Presse',publication:'Publication',expo_passee:'Exposition passée',marche:'Marché',autre:'Autre'};
const ST={todo:'À traiter',fix:'À corriger',ok:'Validée',no:'Écartée',published:'Publiée'};
const TABS=[['todo','À traiter'],['fix','En attente'],['ok','Validées'],['no','Écartées']];
const VIEWS=[['bulletin','Bulletin'],['notes','Notes'],['demandes','Demandes'],['artistes','Artistes'],['agenda','Agenda'],['newsletter','Newsletter'],['fiches','Fiches et CV'],['contacts','Contacts presse'],['regles','Règles'],['referentiels','Artistes et sources'],['equipe','Équipe']];
const visibleViews=()=>VIEWS.filter(([k])=>k!=='equipe'||role==='admin');
const PEOPLE=['Cécile','Rosie','Francis','Delphine','Aïssata',"L'artiste",'Vernissage'];

/* ===== État ===== */
const C=window.VEILLE_CONFIG||{};
const sb=window.supabase.createClient(C.supabaseUrl,C.supabaseAnonKey);
let me='',role='',team=[],artists=[],items=[],digest=null,notes=[],rules=[],siteEv=[],requests=[],nls=[],nlItems=[],decisionsLog=[];
let view='bulletin',tab='todo',openId=null,order=[],selecting=false,selected=new Set(),pending=new Set(),undo=null,undoTimer=null;
let filt={q:'',artist:'',kind:'',owner:''},keys=localStorage.getItem('veille-raccourcis')==='1',loaded=false,mobileList=false,detail=null,changes=[],sources=[],editions=[],loadErrors=[];
const repliesFor=i=>requests.filter(r=>r.item_id===i.id&&r.status==='répondue'&&r.asked_by===me);
const proposals=i=>changes.filter(c=>c.item_id===i.id&&c.state==='pending');
const flagged=i=>proposals(i).length>0||repliesFor(i).length>0;
const actionable=r=>(r.assigned_to===me&&r.status==='ouverte')||(r.asked_by===me&&r.status==='répondue');
const editorial=i=>i.kind!=='marche'&&i.merged_into==null&&['ok','published'].includes(i.status);
let editionTarget=null,fetchGeneration=0,marks=new Set(),lastComplete=null,confirmedBatch=[];
const canDecide=()=>role==='admin'||role==='equipe';

/* ===== Chargement ===== */
async function loadAll(){
  const generation=++fetchGeneration,since=addDays(dayAbj(),-180);
  const q=await Promise.all([
    sb.rpc('my_role'),sb.rpc('team_members'),
    sb.from('artists').select('id,name,grp,page_fr,page_en,cv_verifie_le,aliases,liaison,instagram,website,cv_url,cv_maj').eq('active',true).order('name'),
    sb.from('items').select('id,d,artist_ids,artist_names,kind,title,venue,city,country,start_date,end_date,dates_text,summary,action,source,url,links,score,confidence,on_site,site_match_url,comparison_state,compared_at,fiche_fr,fiche_en,status,comment,decided_by,decided_at,version,note_id,created_at,image_url,apercu,merged_into,merged_reason,edition_revision').gte('d',since).order('d',{ascending:false}).limit(3000),
    sb.from('digests').select('d,data,created_at').order('d',{ascending:false}).limit(30),
    sb.from('notes').select('*').order('created_at',{ascending:false}).limit(200),
    sb.from('rules').select('*').order('created_at'),
    sb.from('site_events').select('id,title,artists,url,date_text,section,seen_at,published_on').limit(2000),
    sb.from('requests').select('*').order('asked_at',{ascending:false}).limit(500),
    sb.from('item_changes').select('id,item_id,before_data,after_data,evidence_url,reason,state,created_at,created_by,reviewed_at,reviewed_by,decision_id,base_version').order('created_at',{ascending:false}).limit(1000),
    sb.from('sources').select('id,name,artist_id,status,url,last_ok_at,last_error,frequency'),
    sb.rpc('edition_site'),sb.from('item_marks').select('item_id')
  ]);
  if(generation!==fetchGeneration)return false;
  const sections=['droits','équipe','artistes','informations','collecte','notes','règles','site','demandes','modifications','sources','édition','repères personnels'];
  marks=new Set((q[12].data||[]).map(m=>m.item_id));
  lastComplete=q[4].data?.find(d=>d.data?.stats?.sources_ko===0&&d.data?.stats?.sources_ok>0);
  loadErrors=sections.filter((s,k)=>q[k].error);
  changes=q[9].data||[];sources=q[10].data??null;editions=q[11].data??null;poolKey='';
  const bad=q.find(r=>r.error);
  if(q[2].error||q[3].error){fatal(q[2].error||q[3].error);return false}
  role=q[0].data||'';team=q[1].data||[];artists=q[2].data;items=q[3].data;digest=(q[4].data||[])[0]||null;
  notes=q[5].data||[];rules=q[6].data||[];siteEv=q[7].data||[];requests=q[8].data||[];
  if(bad)console.warn(bad.error);
  // Une réponse ou un changement peut porter sur un fait de plus de six mois.
  const ids=[...new Set([...marks,...openReqs().map(r=>r.item_id),...changes.filter(c=>c.state==='pending').map(c=>c.item_id)])].filter(id=>!items.some(i=>i.id===id));
  if(ids.length){const r=await sb.from('items').select('*').in('id',ids);if(!r.error)items.push(...r.data);else loadErrors.push('historique')}
  await loadNl();loaded=true;return true;
}
async function loadNl(){
  const [n,ni]=await Promise.all([sb.from('newsletters').select('*').order('issue_date',{ascending:false}).limit(30),sb.from('newsletter_items').select('*')]);
  nls=n.data||[];nlItems=ni.data||[];
  loadErrors=loadErrors.filter(s=>s!=='newsletter');if(n.error||ni.error)loadErrors.push('newsletter');
}
function fatal(e){
  $('#content').innerHTML=`<div class="empty"><h2>Accès refusé ou base indisponible</h2><p>${esc(e&&e.message||'')}. Votre adresse est-elle autorisée ? Rechargez la page, ou reconnectez-vous.</p><div class="actions"><button class="button" data-act="reload">Recharger</button><button class="link" data-act="logout">Se déconnecter</button></div></div>`;
  $('#content').setAttribute('aria-busy','false');
}

/* ===== Bulletin : données ===== */
const bulletinDay=()=>digest?digest.d:null;
const inBulletin=i=>i.merged_into==null&&i.comparison_state!=='déjà en ligne';
const openReqs=()=>requests.filter(r=>r.status!=='close');
function rank(i){
  const today=dayAbj(),soon=addDays(today,14);
  const urgent=(i.start_date&&i.start_date>=today&&i.start_date<=soon)||(i.end_date&&i.end_date>=today&&i.end_date<=soon);
  if(urgent||((i.score||0)>=4&&i.confidence!=='vérifié'))return 0;
  if(i.confidence==='vérifié'&&i.comparison_state!=='non contrôlé')return 1;
  if(i.comparison_state==='non contrôlé'||i.confidence==='à vérifier')return 2;
  return 3;
}
function computeOrder(){
  const known=new Set(order);
  const fresh=items.filter(i=>!known.has(i.id)).sort((a,b)=>(a.d===b.d?0:(a.d<b.d?1:-1))||rank(a)-rank(b)||(b.score||0)-(a.score||0)||a.id-b.id).map(i=>i.id);
  order=order.filter(id=>items.some(i=>i.id===id)).concat(fresh);
}
function byOrder(list){const pos=new Map(order.map((id,k)=>[id,k]));return list.slice().sort((a,b)=>(pos.get(a.id)??1e9)-(pos.get(b.id)??1e9))}
function matches(i){
  const q=filt.q.trim().toLowerCase();
  if(q){const hay=[i.title,i.venue,i.city,i.country,i.summary,i.source,...(i.artist_names||[])].join(' ').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
    if(!hay.includes(q.normalize('NFD').replace(/\p{Diacritic}/gu,'')))return false}
  if(filt.artist&&!(i.artist_names||[]).includes(filt.artist))return false;
  if(filt.kind&&i.kind!==filt.kind)return false;
  if(filt.owner&&!requests.some(r=>r.item_id===i.id&&r.status!=='close'&&r.assigned_to===filt.owner))return false;
  return true;
}
const filtersOn=()=>!!(filt.q||filt.artist||filt.kind||filt.owner);
function tabList(t){
  const all=items.filter(i=>i.merged_into==null&&(flagged(i)?t==='todo':inBulletin(i)&&(t==='ok'?['ok','published'].includes(i.status):i.status===t)));
  return byOrder(all).sort((a,b)=>Number(flagged(b))-Number(flagged(a)));
}

/* ===== Bulletin : rendu ===== */
function renderHeading(){
  const bd=bulletinDay(),today=dayAbj();
  if(view!=='bulletin'){
    const T=Object.fromEntries(VIEWS);$('#dateline').innerHTML=`<span>${esc(frLong(today))}</span>`;
    $('#heading').textContent=view==='notes'?'Noter une info':T[view];
    const L={notes:"Dictez ou tapez une info entendue : elle est enregistrée tout de suite, puis attend la prochaine vérification.",demandes:'Les vérifications confiées à un membre de l’équipe, et leurs réponses.',artistes:'Pour chaque artiste : l’historique de la veille, ce qui manque au site et la dernière actualité publiée.',agenda:'Expositions validées ou à traiter, en cours et à venir.',newsletter:'Choisissez les faits validés d’une période et copiez la matière. Vous restez l’autrice de la newsletter.',fiches:'Textes préparés pour le site, réservés aux faits validés et publiables. Copier ne vaut pas publication.',contacts:'Journalistes, critiques et commissaires à solliciter pour faire connaître les artistes et la galerie.',regles:'Vos consignes de tri, écrites en clair. Elles guident la prochaine collecte.'};
    $('#lede').textContent=L[view]||'';$('#lede').hidden=false;$('#progress').innerHTML='';return;
  }
  $('#lede').hidden=true;
  const s=digest?.data?.stats||{},partial=Number(s.sources_ko)>0;
  const stamp=!bd?'Aucune collecte':bd!==today?'Dernier bulletin du '+frShort(bd):'Collecte du jour';
  const health=`<button type="button" data-act="collect" class="health${partial||bd!==today?' caution':''}">${esc(partial?(bd===today?'Collecte partielle':stamp+' · partielle')+' · '+s.sources_ko:stamp)}${partial?'<span class="long">source'+(s.sources_ko>1?'s':'')+' indisponible'+(s.sources_ko>1?'s':'')+'</span>':''}</button>`;
  $('#heading').textContent=bd===today?'Ce matin':'Veille';
  $('#dateline').textContent=fmt(today,{day:'numeric',month:'short',year:'numeric'});
  $('#progress').innerHTML=health+(partial&&lastComplete?`<small>Dernière collecte complète · ${esc(frShort(lastComplete.d))}</small>`:'');
  const queueItems=tabList(tab).filter(matches),count=queueItems.length;
  $('#mobileHead').innerHTML=`<button data-act="list" aria-expanded="${mobileList}" aria-controls="queue">${mobileList?'Retour':filtersOn()?'Liste filtrée':tab==='todo'?'Liste':Object.fromEntries(TABS)[tab]} · ${count} ${icon('down')}</button>${health}`;
}
function renderTabs(){
  const n=t=>tabList(t).length;
  $('#tabs').innerHTML=TABS.map(([k,l])=>`<button aria-pressed="${tab===k}" data-tab="${k}">${l} <b>${n(k)}</b></button>`).join('');
  $('#state').innerHTML=TABS.map(([k,l])=>`<option value="${k}"${tab===k?' selected':''}>${l} (${n(k)})</option>`).join('');
}
function renderFilters(){
  const keep=(sel,vals,label,f=v=>v)=>{const cur=sel.value;sel.innerHTML=`<option value="">${label}</option>`+vals.map(v=>`<option value="${esc(v)}">${esc(f(v))}</option>`).join('');sel.value=vals.includes(cur)?cur:''};
  keep($('#fArtist'),[...new Set(items.flatMap(i=>i.artist_names||[]))].sort((a,b)=>a.localeCompare(b,'fr')),'Tous');
  keep($('#fKind'),Object.keys(KIND).filter(k=>items.some(i=>i.kind===k)),'Tous',k=>KIND[k]);
  keep($('#fOwner'),team.map(t=>t.email),'Personne en particulier',e=>who(e));
  $('#filterLabel').textContent=filtersOn()?'Filtres actifs':'Filtres';
}
function confHtml(i){
  if(i.confidence==='vérifié')return `<span class="conf">${icon('verify')}Source vérifiée</span>`;
  if(i.confidence==='probable')return `<span class="conf">${icon('more')}Probable</span>`;
  return `<span class="conf uncertain">${icon('question')}À vérifier</span>`;
}
function compareHtml(i){
  const scope=`relevé des Actualités et de la Presse${i.compared_at?' du '+frShort(i.compared_at):''}`;
  if(i.comparison_state==='nouveau')return `<span class="compare">${icon('more')}Non trouvé sur le site · ${esc(scope)}</span>`;
  if(i.comparison_state==='complément')return `<span class="compare">${icon('more')}Complément d’une actualité en ligne${safeUrl(i.site_match_url)?` · <a href="${esc(i.site_match_url)}" target="_blank" rel="noopener">voir</a>`:''}</span>`;
  if(i.comparison_state==='déjà en ligne')return `<span class="compare">${icon('check')}Déjà sur le site</span>`;
  return `<span class="compare warn">${icon('question')}Comparaison au site non effectuée</span>`;
}
function datesOf(i){
  if(i.start_date&&i.end_date)return (i.start_date.slice(0,4)===i.end_date.slice(0,4)?frShort(i.start_date):frDate(i.start_date))+' – '+frDate(i.end_date);
  if(i.start_date)return 'Dès le '+frDate(i.start_date);
  return i.end_date?'Jusqu’au '+frDate(i.end_date):i.dates_text||'';
}
function whereOf(i){return [[i.venue,i.city,i.country].filter(Boolean).join(', '),datesOf(i)].filter(Boolean).join(' · ')}
function sourceLink(i,cls='source'){const u=safeUrl(i.url);return u?`<a class="${cls}" href="${esc(u)}" target="_blank" rel="noopener" data-src="${i.id}">${esc(i.source||'Source')}${icon('arrow')}</a>`:`<span class="${cls} muted">${esc(i.source||'Source non cliquable')}</span>`}
function initials(i){return esc(((i.artist_names||[])[0]||'?').split(/[\s-]+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase())}
function thumbHtml(i,cls='thumb'){const u=safeUrl(i.image_url);return `<span class="${cls}${u?'':' noimg'}" aria-hidden="true">${u?`<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add('noimg');this.remove()">`:''}<em>${initials(i)}</em></span>`}
function previewBtn(i){return i.apercu?`<button class="peek" data-read="${i.id}">${icon('eye')}Aperçu</button>`:''}
function featureHtml(i){
  const n=i.note_id&&notes.find(x=>x.id===i.note_id);
  const rq=requests.filter(r=>r.item_id===i.id&&r.status!=='close');
  const busy=pending.has(i.id),answer=repliesFor(i)[0],proposed=proposals(i),readOnly=i.merged_into!=null||i.comparison_state==='déjà en ligne'&&!flagged(i);
  const isRel=i.status==='todo'&&bulletinDay()&&i.d<bulletinDay();
  let decide='';
  if(readOnly)decide=i.merged_into?`<button class="link" data-goitem="${i.merged_into}">Voir le fait regroupé</button>`:'<p class="state">Hors du tri · déjà en ligne</p>';
  else if(!canDecide())decide=`<p class="state">${icon('lock')} Lecture seule : votre compte peut consulter mais pas décider.</p>`;
  else if(proposed.length)decide='<p class="state">Examinez les changements proposés avant toute autre décision.</p>';
  else if(answer)decide=`<div class="btns"><button class="button dark" data-editfact="${i.id}">Corriger et valider</button><button class="button" data-dec="fix" data-id="${i.id}">Redemander</button><button class="link" data-confirmfact="${i.id}">Valider sans modifier</button><button class="dis" data-dec="no" data-id="${i.id}">Écarter</button></div>`;
  else if(i.status==='todo')decide=`<div class="btns" role="group" aria-label="Décision">
      <button class="button dark" data-dec="ok" data-id="${i.id}"${busy?' disabled':''}>${icon('check')}Valider</button>
      <button class="button" data-dec="fix" data-id="${i.id}"${busy?' disabled':''}>${icon('pen')}À corriger</button>
      <button class="dis" data-dec="no" data-id="${i.id}"${busy?' disabled':''}>${icon('x')}Écarter</button></div>`;
  else decide=`<div class="btns"><span class="state">${esc(ST[i.status])}${i.decided_by?' par '+esc(who(i.decided_by)):''}${i.decided_at?' · '+esc(frWhen(i.decided_at)):''}</span>
      ${i.status!=='ok'?`<button class="button" data-dec="ok" data-id="${i.id}"${busy?' disabled':''}>${icon('check')}Valider</button>`:''}
      ${i.status!=='no'?`<button class="dis" data-dec="no" data-id="${i.id}"${busy?' disabled':''}>${icon('x')}Écarter</button>`:''}
      <button class="link" data-dec="todo" data-id="${i.id}"${busy?' disabled':''}>Remettre à traiter</button></div>`;
  return `<article class="feature" id="f-${i.id}" aria-labelledby="t-${i.id}">
    <div class="identity">
      ${safeUrl(i.image_url)?`<button class="zoom" data-zoom="${i.id}" aria-label="Agrandir l’image de la source">${thumbHtml(i,'fig')}</button>`:''}
      <div class="byline"><span class="type">${esc(KIND[i.kind]||i.kind)}</span>${confHtml(i)}</div>
      <h2 id="t-${i.id}" tabindex="-1">${esc((i.artist_names||[]).join(', ')||'Artiste non identifié')}</h2>
      <p class="subject">${esc(i.title)}</p>
      <p class="where">${esc(whereOf(i))||'<span class="muted">Lieu et dates non précisés</span>'}</p>
    </div>
    <div class="proof">
      ${i.kind==='marche'?`<p class="private">${icon('lock')}Information interne · jamais publiée ni envoyée</p>`:''}
      <p class="summary">${esc(i.summary)}</p>
      ${proposed.map(c=>changeBlock(c,i)).join('')}
      ${n?`<div class="quote">« ${esc(n.text)} »<span>Note de ${esc(who(n.author))}${n.heard_from?', entendu de '+esc(n.heard_from):''} · ${esc(frWhen(n.created_at))}</span></div>`:''}
      <div class="fact">${sourceLink(i)}${previewBtn(i)}${compareHtml(i)}</div>
      ${(i.links||[]).filter(l=>safeUrl(l.url)).length?`<p class="seen">Autres sources : ${(i.links||[]).filter(l=>safeUrl(l.url)).map(l=>`<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label||new URL(l.url).hostname)}</a>`).join(' · ')}</p>`:''}
      ${i.comment&&i.status!=='todo'?`<div class="note"><b>Motif :</b> ${esc(i.comment)}</div>`:''}
      ${rq.map(r=>`<div class="note"><b>Demande à ${esc(who(r.assigned_to))}</b> (${esc(frWhen(r.asked_at))}) : ${esc(r.question)}${r.reply?`<br><b>Réponse :</b> ${esc(r.reply)}${safeUrl(r.reply_url)?` · <a href="${esc(r.reply_url)}" target="_blank" rel="noopener">preuve</a>`:''}`:''}${claudeState(r)}</div>`).join('')}
      <p class="seen">Repéré le ${esc(frDate(i.d))}${isRel?' · à reprendre':''}${i.action?' · '+esc(i.action):''}</p>
      ${decide}
      <div class="fineTools">${loadErrors.includes('repères personnels')?'':`<button class="link" data-mark="${i.id}" aria-pressed="${marks.has(i.id)}">${marks.has(i.id)?'★ Retirer de mes repères':'☆ À reprendre pour moi'}</button>`}${canDecide()&&!readOnly&&!answer&&!proposed.length?`<button class="link" data-editfact="${i.id}">Modifier les faits</button>`:''}${canDecide()&&!readOnly&&i.status!=='no'?`<button class="link" data-linkfact="${i.id}">Regrouper des sources</button>`:''}${editorial(i)?`<button class="link" data-view="fiches" data-edition="${i.id}">Voir l’édition</button>`:''}</div>
      ${linkedSources(i)}${historyBlock(i)}
      <p class="err" id="err-${i.id}" role="alert"></p>
    </div>
  </article>`;
}
function signal(i){
  if(proposals(i).length)return 'Changement proposé';
  if(repliesFor(i).length)return 'Réponse reçue';
  if(openReqs().some(r=>r.item_id===i.id))return 'Vérification demandée';
  if(i.kind==='marche')return 'Marché · interne';
  if(i.status!=='todo')return ST[i.status]||'À relire';
  if(i.confidence!=='vérifié')return 'À vérifier';
  if(i.comparison_state==='complément')return 'Complément au site';
  if(i.comparison_state==='non contrôlé')return 'Site à comparer';
  if(i.artist_ids?.length>1)return i.artist_ids.length+' artistes';
  return ({presse:'Nouvel article',expo_institution:'Nouvelle exposition',expo_galerie:'Autre galerie',publication:'Nouvelle publication'})[i.kind]||KIND[i.kind]||'Nouveau fait';
}
function rowHtml(i){
  const checked=selected.has(i.id),blocked=flagged(i);
  const chk=selecting?`<label class="check"><span class="sr">Sélectionner ${esc(i.title)}</span><input type="checkbox" data-pick="${i.id}"${checked?' checked':''}${blocked?' disabled':''}></label>`:'';
  return `<div class="row${checked?' checked':''}" data-row="${i.id}">${chk}
    <button class="mainRow" aria-current="${!selecting&&i.id===openId}" data-open="${i.id}"${blocked&&selecting?' disabled':''}>${thumbHtml(i)}<span class="rowtext"><b>${esc(i.artist_names?.join(', ')||'Artiste à identifier')}</b><span>${esc(i.title)}</span><small>${marks.has(i.id)?'★ · ':''}${esc(signal(i))}</small></span><span aria-hidden="true">›</span></button></div>`;
}
function emptyHtml(){
  const bd=bulletinDay(),today=dayAbj(),todoAll=tabList('todo');
  if(filtersOn())return `<div class="empty"><h2>Aucun résultat pour ces filtres</h2><p>${todoAll.length} information${todoAll.length>1?'s':''} reste${todoAll.length>1?'nt':''} à traiter hors filtres.</p><div class="actions"><button class="button" data-act="clear">Effacer les filtres</button></div></div>`;
  if(tab!=='todo')return `<div class="empty"><h2>Rien dans « ${esc(Object.fromEntries(TABS)[tab])} »</h2></div>`;
  if(!bd)return `<div class="empty"><h2>Aucune collecte pour l’instant</h2><p>La collecte du matin n’a encore rien enregistré. Vous pouvez déjà noter une info entendue.</p><div class="actions"><button class="button" data-act="note">Noter une info</button></div></div>`;
  if(pending.size)return `<div class="empty"><h2>Enregistrement en cours…</h2><p>${pending.size} décision${pending.size>1?'s':''} en attente de confirmation.</p></div>`;
  const dayItems=items.filter(i=>inBulletin(i)&&i.d===bd);
  const oq=openReqs().length;
  if(bd<today&&!dayItems.length)return `<div class="empty"><h2>Collecte du jour absente</h2><p>Le dernier bulletin date du ${esc(frDate(bd))}. Ce n’est pas forcément une journée calme : la collecte n’a peut-être pas tourné.</p></div>`;
  if(digest?.data?.stats?.sources_ko&&!dayItems.length)return '<div class="empty"><h2>Aucun fait à trier</h2><p>Certaines sources n’ont pas pu être consultées.</p><button class="link" data-act="collect">Vérifier la collecte</button></div>';
  if(!dayItems.length)return `<div class="empty"><h2>Aucune nouveauté ce matin</h2><p>La collecte du ${esc(frDate(bd))} n’a rien trouvé de nouveau qui ne soit déjà sur le site.${digest&&digest.data&&digest.data.headline?' '+esc(digest.data.headline):''}</p></div>`;
  const c=s=>dayItems.filter(i=>s.includes(i.status)).length;
  return `<div class="empty"><h2>Tri du matin terminé</h2><p>${c(['ok','published'])} validée${c(['ok','published'])>1?'s':''}, ${c(['fix'])} à corriger, ${c(['no'])} écartée${c(['no'])>1?'s':''}.${oq?` ${oq} demande${oq>1?'s':''} de vérification encore ouverte${oq>1?'s':''}.`:''}</p><div class="actions">${oq?'<button class="button" data-view="demandes">Voir les demandes</button>':''}<button class="link" data-tab="fix">Voir les corrections</button></div></div>`;
}
function renderBulletin(){
  renderTabs();renderFilters();renderHeading();
  const all=tabList(tab),shown=all.filter(matches),bd=bulletinDay();
  $('#main').classList.toggle('listing',mobileList||selecting);
  $('[data-act=select]').setAttribute('aria-pressed',selecting);
  $('[data-act=select]').hidden=!canDecide();
  $('#filterCount').hidden=!filtersOn();$('#filterCount').textContent=`${shown.length} sur ${all.length} · ${Object.fromEntries(TABS)[tab]}`;
  renderBatch(shown.filter(i=>!flagged(i)));
  if(!shown.some(i=>i.id===openId))openId=shown[0]?.id??null;
  const list=$('#queue'),pos=shown.findIndex(i=>i.id===openId),f=shown[pos];
  const backlog=tab==='todo'&&bd?shown.filter(i=>!flagged(i)&&i.d<bd):[];
  const old=new Set(backlog.map(i=>i.id));
  const todayCount=shown.filter(i=>i.d===bd).length;
  $('#queueSummary').textContent=tab==='todo'&&bd&&backlog.length?todayCount+' du bulletin · '+backlog.length+' des jours précédents'+(shown.length-todayCount-backlog.length>0?' · '+(shown.length-todayCount-backlog.length)+' à relire':''):'';
  $('#queueSummary').hidden=!$('#queueSummary').textContent;
  list.innerHTML=`${marks.size?`<button class="flagShelf" data-act="marks">À reprendre pour moi · ${marks.size}</button>`:''}<div class="rows">${shown.filter(i=>!old.has(i.id)).map(rowHtml).join('')}${backlog.length?`<p class="earlier">Jours précédents · ${backlog.length}</p>${backlog.map(rowHtml).join('')}`:''}</div>${!shown.length?'<p class="muted">Aucune information dans cette liste.</p>':''}`;
  const label=`<div class="readerBar"><strong>${f?esc(signal(f)):''}</strong><div>${pos>0?'<button data-step="-1" aria-label="Précédent">←</button>':''}<span>${pos+1} / ${shown.length}</span>${pos+1<shown.length?'<button data-step="1">Suivant →</button>':''}</div></div>`;
  $('#content').innerHTML=selecting?'<div class="empty"><h2>Sélection multiple</h2><p>Seules les lignes cochées seront écartées. Les réponses et les changements se traitent individuellement.</p></div>':f?label+featureHtml(f):emptyHtml();
  const active=list.querySelector('[aria-current=true]');
  if(active&&list.clientHeight&&list.scrollHeight>list.clientHeight){
    const offset=active.getBoundingClientRect().top-list.getBoundingClientRect().top;
    if(offset<0||offset+active.offsetHeight>list.clientHeight)list.scrollTop+=offset-12;
  }
}
function renderBatch(shown){
  const b=$('#batch');
  if(!selecting){b.hidden=true;b.innerHTML='';return}
  [...selected].forEach(id=>{if(!shown.some(i=>i.id===id))selected.delete(id)});
  b.hidden=false;
  b.innerHTML=`<span>${selected.size} sélectionnée${selected.size>1?'s':''} sur ${shown.length} visibles</span><div class="flex">
    <button class="link" data-act="selAll">Tout cocher</button><button class="link" data-act="selNone">Tout décocher</button>
    <button class="button dark" data-act="batchNo"${selected.size&&canDecide()?'':' disabled'}>Écarter la sélection</button><button class="button" data-act="select">Terminer</button></div>`;
}
function renderFoot(){
  const s=(digest&&digest.data&&digest.data.stats)||{};
  const auto=items.filter(i=>i.comparison_state==='déjà en ligne').length;
  $('#foot').innerHTML=`<div class="flex">${digest?`<button data-act="collect">Collecte du ${esc(frShort(digest.d))}${s.sources_ko?` · ${s.sources_ko} source${s.sources_ko>1?'s':''} en échec`:''}</button>`:''}${auto?`<button data-act="online">${auto} info${auto>1?'s':''} déjà en ligne mise${auto>1?'s':''} de côté</button>`:''}<span>Rien n’est publié ni envoyé automatiquement.</span></div>
  <div class="flex"><button data-act="help">Mode d’emploi</button><button data-act="logout">Se déconnecter</button></div>`;
}
function renderViews(){
  const count=requests.filter(actionable).length;
  const current=view==='newsletter'?'fiches':view;
  const link=(key,label)=>`<button ${key==='plus'?'data-act="menu"':'data-view="'+key+'"'} aria-current="${current===key||key==='plus'&&!['bulletin','demandes','artistes','fiches','notes','contacts'].includes(current)}">${label}${key==='demandes'&&count?` <b>${count}</b>`:''}</button>`;
  $('#views').innerHTML=link('bulletin','Veille')+link('demandes','Demandes')+link('artistes','Artistes')+link('fiches','Édition')+link('contacts','Contacts')+link('plus','Plus');
  $('#mobileNav').innerHTML=link('bulletin','Bulletin')+link('demandes','Demandes')+link('notes','+ Noter')+link('plus','Plus');
  $('#switcher').innerHTML=['fiches','newsletter'].includes(view)?link('fiches','Fiches et CV').replace('aria-current="true"','aria-current="'+(view==='fiches')+'"')+link('newsletter','Newsletter').replace('aria-current="false"','aria-current="'+(view==='newsletter')+'"'):['artistes','agenda'].includes(view)?link('artistes','Artistes')+link('agenda','Agenda'):'';
  $('#main').classList.toggle('inbox',view==='bulletin'&&!detail);
  $('#rail').hidden=!!detail;
  $('#queue').hidden=view!=='bulletin';
  if(view!=='bulletin')$('#queueSummary').hidden=true;
  $('#mobileHead').hidden=view!=='bulletin';
  $('#warnLoad').hidden=!loadErrors.length;
  $('#warnLoad').textContent=loadErrors.length?'Chargement incomplet · '+loadErrors.join(', ')+' · Recharger':'';
}
function focusReader(){
  const h=$('#content .feature h2')||$('#content');h.focus({preventScroll:true});
  const r=$('#content').getBoundingClientRect();if(r.top<0||r.top>innerHeight*.45)window.scrollTo(0,0);
}
async function openExact(id){
  const origin=detail||{view,scroll:window.scrollY};
  closeDlg();
  let it=items.find(i=>i.id===id);
  if(!it){
    const {data,error}=await sb.from('items').select('*').eq('id',id).single();
    if(error||!data||data.id!==id)return alertDlg('Fiche indisponible','L’information demandée ne peut pas être ouverte.');
    it=data;items.push(it);
  }
  selecting=false;selected.clear();detail={...origin,id};view='bulletin';render();window.scrollTo(0,0);focusReader();
}
function backToList(){
  if(!detail)return;
  const prev=detail;detail=null;go(prev.view);window.scrollTo(0,prev.scroll);
}
function render(){
  if(!loaded)return;
  const ae=document.activeElement;
  if(ae&&['TEXTAREA','INPUT','SELECT'].includes(ae.tagName)&&$('#content').contains(ae)&&view!=='bulletin')return;
  computeOrder();renderViews();renderHeading();renderFoot();
  $('#bulletinBar').hidden=view!=='bulletin';
  $('#content').setAttribute('aria-busy','false');
  if(detail){
    const i=items.find(i=>i.id===detail.id);
    $('#content').innerHTML=`<div class="detailPage"><div class="readerBar"><button data-act="back">← Retour · ${esc(Object.fromEntries(VIEWS)[detail.view])}</button><strong>${i?esc(signal(i)):''}</strong></div>${i?featureHtml(i):'<p>Cette fiche n’est plus dans la période chargée.</p>'}</div>`;
    return;
  }
  if(view==='bulletin')renderBulletin();
  else $('#content').innerHTML=`<div class="panel">${({notes:viewNotes,demandes:viewDemandes,artistes:viewArtistes,agenda:viewAgenda,newsletter:viewNewsletter,fiches:viewFiches,regles:viewRegles,referentiels:viewRefs,equipe:viewEquipe,contacts:viewContacts})[view]()}</div>`;
  if(view==='notes')setupMic($('#nt'),$('#mic'),$('#micMsg'),'veille-note-brouillon');
  if(view==='newsletter')refreshPool();
  if(view==='fiches')refreshFiches().then(()=>{
    if(!editionTarget)return;
    const out=document.querySelector('[data-ed-id="'+editionTarget+'"]');
    if(out){out.focus({preventScroll:true});out.scrollIntoView({block:'start'})}
    editionTarget=null;
  });
  if(view==='referentiels')refreshRefs();
  if(view==='contacts')refreshContacts();
  if(view==='equipe')refreshTeam();
}
function go(v){clearTimeout(qT);detail=null;mobileList=false;view=v;selecting=false;selected.clear();render();$('#heading').focus();window.scrollTo(0,0)}

/* ===== Décisions ===== */
function errMsg(e){
  const m=(e&&e.message)||String(e);
  if(m.startsWith('CONFLIT|')){const [,st,by,at]=m.split('|');return `Quelqu’un a décidé entre-temps : ${ST[st]||st}${by?' par '+who(by):''}${at?' à '+at:''}. La fiche a été rechargée, relisez-la.`}
  if(/Failed to fetch|NetworkError|network/i.test(m))return 'Non enregistré : connexion indisponible. Réessayez.';
  return 'Non enregistré : '+m;
}
async function decide(id,status,reason=null,assign=null){
  const it=items.find(i=>i.id==id);if(!it||pending.has(it.id)||selecting||proposals(it).length||it.merged_into)return false;
  if(!canDecide()){live('Lecture seule');return false}
  const currentPosition=tabList(tab).filter(matches).findIndex(i=>i.id===it.id);
  pending.add(it.id);render();
  const req=uuid();let r;
  for(let k=0;k<2;k++){r=await sb.rpc('decide_item',{p_item:it.id,p_status:status,p_reason:reason,p_version:it.version,p_request:req,p_assign:assign||null});
    if(!r.error||!/fetch|network/i.test(r.error.message))break;await new Promise(x=>setTimeout(x,800))}
  pending.delete(it.id);
  if(r.error){
    if(/^CONFLIT\|/.test(r.error.message)){await reloadItem(it.id)}
    render();const e=document.getElementById('err-'+it.id);if(e)e.textContent=errMsg(r.error);live(errMsg(r.error));return false;
  }
  Object.assign(it,{status:r.data.status,version:r.data.version,decided_by:r.data.decided_by,decided_at:r.data.decided_at,comment:r.data.comment});
  await reloadRequests();await loadNl();poolKey='';
  const verb={ok:'Validée',fix:'Mise à corriger',no:'Écartée',todo:'Remise à traiter'}[status];
  const ficheNote=status==='ok'&&it.kind!=='marche'&&!it.fiche_fr&&!it.fiche_en?' · textes à préparer dans Édition':'';
  showUndo(`${verb} : ${(it.artist_names||[]).join(', ')}${ficheNote}`,{decision:r.data.decision_id});
  if(detail){backToList();live(verb);return true}
  const remaining=tabList(tab).filter(matches),next=remaining[Math.min(Math.max(0,currentPosition),remaining.length-1)];openId=next?next.id:null;render();
  const h=next&&document.getElementById('t-'+next.id);if(h)h.focus();else $('#content').focus();
  live(`${verb}. ${next?'Suivante : '+(next.artist_names||[]).join(', '):''}`);
  return true;
}
async function reloadItem(id){const r=await sb.from('items').select('*').eq('id',id).single();if(!r.error){const k=items.findIndex(i=>i.id===id);if(k>=0)items[k]=r.data}}
async function reloadRequests(){const r=await sb.from('requests').select('*').order('asked_at',{ascending:false}).limit(500);if(!r.error)requests=r.data}
function showUndo(text,payload){
  undo=payload;$('#undoText').textContent=text;$('#undoBar').hidden=false;
  clearTimeout(undoTimer);undoTimer=setTimeout(()=>{$('#undoBar').hidden=true;undo=null},12000);
}
async function doUndo(){
  if(!undo)return;const u=undo;undo=null;$('#undoBar').hidden=true;
  const r=u.batch?await sb.rpc('undo_batch',{p_batch:u.batch}):await sb.rpc('undo_decision',{p_decision:u.decision,p_request:uuid()});
  if(r.error){live(errMsg(r.error));alertDlg('Annulation impossible',errMsg(r.error))}
  else live('Décision annulée.');
  await loadAll();render();
}
function openCorrection(id){
  const it=items.find(i=>i.id==id);if(!it)return;
  const others=team.filter(t=>t.email!==me&&t.role!=='lecture');
  dlg(`<h2 id="dlgTitle">À corriger</h2><p class="muted">${esc((it.artist_names||[]).join(', '))} · ${esc(it.title)}</p>
   <form id="fixForm" novalidate><label>Que faut-il vérifier ou corriger ?<textarea id="fixText" required placeholder="Ex. : confirmer la date de clôture et joindre la page du musée"></textarea></label>
   <div class="btns"><button type="button" class="button mic" id="fixMic" aria-pressed="false">Dicter</button><span class="muted" id="fixMicMsg"></span></div>
   <label>Confier la vérification à<select id="fixWho"><option value="">Moi-même (correction personnelle)</option><option value="claude">Claude (cherche la preuve et propose la correction)</option>${others.map(t=>`<option value="${esc(t.email)}">${esc(t.name)}</option>`).join('')}</select></label>
   <small id="fixWhoHelp" hidden>Claude cherche la source officielle, répond avec le lien de preuve et prépare la correction. Rien n’est modifié sans votre validation.</small>
   <p class="err" id="fixErr" role="alert"></p>
   <div class="actions"><button class="button dark" type="submit">Enregistrer</button><button class="button" type="button" data-act="close">Annuler</button></div></form>`);
  const prior=repliesFor(it)[0];if(prior){$('#fixWho').value=prior.assigned_to;$('#fixWho').required=true;$('#fixWho').options[0].textContent='Choisir un destinataire';$('#fixWho').options[0].disabled=true}
  const helpWho=()=>{$('#fixWhoHelp').hidden=$('#fixWho').value!=='claude'};$('#fixWho').addEventListener('change',helpWho);helpWho();
  const saved=sessionStorage.getItem('fix-'+id);if(saved)$('#fixText').value=saved;
  $('#fixText').addEventListener('input',e=>sessionStorage.setItem('fix-'+id,e.target.value));
  setupMic($('#fixText'),$('#fixMic'),$('#fixMicMsg'),null);
  $('#fixText').focus();
  $('#fixForm').onsubmit=async e=>{e.preventDefault();
    const t=$('#fixText').value.trim();if(!t){$('#fixErr').textContent='Écrivez le point à vérifier avant d’enregistrer.';$('#fixText').focus();return}
    if(prior&&!$('#fixWho').value){$('#fixErr').textContent='Sélectionnez la personne à qui redemander.';return}
    stopMic();const b=e.submitter||$('#fixForm [type=submit]');b.disabled=true;b.textContent='Enregistrement…';
    const ok=await decide(id,'fix',t,$('#fixWho').value);
    if(ok){sessionStorage.removeItem('fix-'+id);closeDlg()}else{b.disabled=false;b.textContent='Enregistrer';const er=document.getElementById('err-'+id);$('#fixErr').textContent=(er&&er.textContent)||'Non enregistré. Votre texte est conservé : réessayez.'}
  };
}
function confirmBatch(){
  const list=tabList(tab).filter(i=>matches(i)&&!flagged(i)&&selected.has(i.id));if(!list.length)return;
  confirmedBatch=list.map(i=>[i.id,i.version]);
  dlg(`<h2 id="dlgTitle">Écarter ${list.length} information${list.length>1?'s':''} ?</h2><ul>${list.map(i=>`<li><b>${esc((i.artist_names||[]).join(', '))}</b> · ${esc(i.title)}</li>`).join('')}</ul>
  <small>Seules ces lignes sont concernées. Vous pourrez annuler le lot juste après, ou depuis le journal.</small><p class="err" id="batchErr" role="alert"></p>
  <div class="actions"><button class="button dark" data-act="batchGo">Écarter ces ${list.length}</button><button class="button" data-act="close">Revenir</button></div>`);
}
async function runBatch(btn){
  const list=tabList(tab).filter(i=>matches(i)&&!flagged(i)&&selected.has(i.id));if(!list.length||list.length!==selected.size||JSON.stringify(list.map(i=>[i.id,i.version]))!==JSON.stringify(confirmedBatch))return alertDlg('Sélection modifiée','Relisez la liste avant de recommencer.');btn.disabled=true;btn.textContent='Enregistrement…';
  const bid=uuid();list.forEach(i=>pending.add(i.id));
  const r=await sb.rpc('decide_batch',{p_items:list.map(i=>i.id),p_versions:list.map(i=>i.version),p_status:'no',p_batch:bid});
  list.forEach(i=>pending.delete(i.id));
  if(r.error){$('#batchErr').textContent=errMsg(r.error)+' Aucune ligne n’a été modifiée.';btn.disabled=false;btn.textContent='Réessayer';await loadAll();return}
  closeDlg();selected.clear();selecting=false;await loadAll();render();
  showUndo(`${list.length} écartée${list.length>1?'s':''}`,{batch:bid});live(`${list.length} informations écartées.`);
}

/* ===== Évolution et preuve d’un fait ===== */
const fields={title:'Titre',venue:'Lieu',city:'Ville',country:'Pays',start_date:'Début',end_date:'Fin',dates_text:'Dates en toutes lettres',summary:'Résumé',kind:'Rubrique',artist_ids:'Artistes',source:'Source',url:'Lien de la source'};
function humanField(k,v){
  if(k==='artist_ids')return (v||[]).map(id=>artists.find(a=>a.id===id)?.name||'#'+id).join(', ');
  if(k==='kind')return KIND[v]||v;
  if(k.endsWith('_date')&&v)return frDate(v);
  return v||'Non renseigné';
}
function differences(a,b){
  return Object.keys(b).map(k=>`<div class="delta"><div><small>${esc(fields[k]||k)} · avant</small>${esc(humanField(k,a[k]))}</div><span aria-hidden="true">→</span><div><small>Après</small>${esc(humanField(k,b[k]))}</div></div>`).join('');
}
function impacts(i){
  if(i.kind==='marche')return 'Marché · cette information reste interne.';
  const basket=nlItems.some(x=>x.item_id===i.id&&x.newsletter_id===curNl()?.id);
  const count=i.artist_ids?.length||0;
  return 'Après une correction, les textes français et anglais sont à revoir'+(count?' ainsi que '+(count===1?'la ligne de CV':'les lignes de CV des '+count+' artistes'):'')+'. '+(basket?'Le dossier newsletter ouvert sera à refaire. ':'')+'La mise en ligne reste manuelle.';
}
function sourceProof(c){return safeUrl(c.evidence_url)?`<a href="${esc(c.evidence_url)}" target="_blank" rel="noopener">Consulter la preuve ↗</a>`:''}
function changeBlock(c,i){
  const keys=Object.keys(c.after_data);
  const delta=keys.length>1&&canDecide()?keys.map(k=>`<div class="chooseChange"><label class="chk"><input type="checkbox" data-field="${esc(k)}" checked>Retenir · ${esc(fields[k]||k)}</label>${differences(c.before_data,{[k]:c.after_data[k]})}</div>`).join(''):differences(c.before_data,c.after_data);
  return `<section class="changeBlock"><h3>${esc(c.reason)}</h3>${delta}
    <div class="flex">${sourceProof(c)}<small>Repéré le ${esc(frWhen(c.created_at))}</small></div>
    <p class="state">${esc(impacts(i))}</p>
    ${canDecide()?`<div class="btns"><button class="button dark" data-review="${c.id}" data-accept="yes">Appliquer et valider</button><button class="button" data-review="${c.id}" data-accept="no">Conserver la version actuelle</button></div>`:''}</section>`;
}
function historyBlock(i){
  const l=changes.filter(c=>c.item_id===i.id&&c.state!=='pending');
  return !l.length?'':`<details class="evolution"><summary>Historique des modifications · ${l.length}</summary>${l.map(c=>`<section><p><b>${esc(({applied:'Appliquée',rejected:'Refusée',undone:'Annulée'})[c.state])}</b> · ${esc(who(c.reviewed_by))} · ${esc(frWhen(c.reviewed_at))}</p>${differences(c.before_data,c.after_data)}<p>${esc(c.reason)} · ${sourceProof(c)}</p></section>`).join('')}</details>`;
}
function linkedSources(i){
  return items.filter(s=>s.merged_into===i.id).map(s=>`<div class="note"><button class="link" data-goitem="${s.id}">${esc(s.title)}</button> · ${esc(s.merged_reason)} ${canDecide()?`<button class="link" data-unlink="${s.id}">Détacher</button>`:''}</div>`).join('');
}
async function mutate(it,rpc,args,label,element){
  if(!canDecide()||pending.has(it.id))return;
  const modal=$('#dialog').open;
  pending.add(it.id);if(element)element.disabled=true;
  let result;
  try{result=await sb.rpc(rpc,args)}catch(error){result={error}}
  pending.delete(it.id);
  if(result.error){
    const e=modal?$('#panel .err'):$('#err-'+it.id);
    if(e)e.textContent=errMsg(result.error);else alertDlg('Action non enregistrée',errMsg(result.error));
    if(element)element.disabled=false;
    if(/^CONFLIT\|/.test(result.error.message)){await loadAll();render()}
    return;
  }
  if(modal)closeDlg();
  const decision=result.data?.decision_id;
  await loadAll();render();live(label);
  if(decision)showUndo(label,{decision});
  if(!detail&&view==='bulletin')focusReader();
}
function reviewProposal(id,accept,button){
  const c=changes.find(c=>c.id===id),it=items.find(i=>i.id===c?.item_id);
  if(!it||c.state!=='pending')return;
  if(accept){
    const boxes=[...button.closest('.changeBlock').querySelectorAll('[data-field]')];
    const keys=boxes.length?boxes.filter(x=>x.checked).map(x=>x.dataset.field):Object.keys(c.after_data);
    if(!keys.length)return alertDlg('Aucun champ retenu','Choisissez au moins un champ ou conservez la version actuelle.');
    return mutate(it,'validate_item_proposal',{p_change:id,p_version:it.version,p_keys:keys,p_request:uuid()},'Modification appliquée et validée',button);
  }
  return mutate(it,'review_item_change',{p_change:id,p_accept:accept,p_version:it.version,p_request:uuid()},accept?'Modification appliquée':'Version actuelle conservée',button);
}
function editFact(id){
  const i=items.find(it=>it.id===id);if(!i||!canDecide()||i.merged_into)return;
  const reply=repliesFor(i)[0],available=artists.slice(),original=i.artist_ids||[];
  original.forEach((id,n)=>{if(!available.some(a=>a.id===id))available.push({id,name:i.artist_names?.[n]||'#'+id})});
  const field=k=>`<label>${fields[k]}<input name="${k}" type="${k.endsWith('_date')?'date':k==='url'?'url':'text'}" value="${esc(i[k])}"${k==='title'?' required':''}></label>`;
  dlg(`<h2 id="dlgTitle">Corriger le fait</h2>${reply?`<blockquote class="quote">${esc(reply.reply)}<span>Réponse de ${esc(who(reply.assigned_to))} · ${sourceProof({evidence_url:reply.reply_url})}</span></blockquote>`:''}
  <form id="editFact"><div class="two">${field('start_date')}${field('end_date')}</div>
  ${field('title')}<div class="two">${field('venue')}${field('city')}</div>
  <label>Résumé à jour<textarea name="summary">${esc(i.summary)}</textarea></label>
  <details><summary>Artistes, rubrique, pays, dates libres et source</summary>
  <div class="artistChecks">${available.map(a=>`<label class="chk"><input type="checkbox" name="artist_ids" value="${a.id}"${original.includes(a.id)?' checked':''}>${esc(a.name)}</label>`).join('')}</div>
  <label>Rubrique<select name="kind">${Object.entries(KIND).filter(([k])=>i.kind!=='marche'||k==='marche').map(([k,v])=>`<option value="${k}"${k===i.kind?' selected':''}>${v}</option>`).join('')}</select></label>
  ${field('country')}${field('dates_text')}${field('source')}${field('url')}</details>
  <label>Motif<input name="reason" required value="${esc(reply?.reply||'')}"></label>
  <label>Preuve · lien HTTPS<input name="proof" type="url" required value="${esc(safeUrl(reply?.reply_url)||safeUrl(i.url))}"></label>
  <div id="deltaPreview"></div><p class="muted">${esc(impacts(i))}</p>
  <p class="err" role="alert"></p>
  <div class="btns"><button type="submit" class="button dark" value="ok">Appliquer et valider</button><button type="submit" class="button" value="save">Enregistrer sans valider</button></div></form>`);
  const form=$('#editFact');
  function read(){
    const fd=new FormData(form),delta={};
    for(const k of Object.keys(fields)){
      if(k==='artist_ids'){
        const checked=fd.getAll(k).map(Number),ids=original.filter(id=>checked.includes(id)).concat(checked.filter(id=>!original.includes(id)));
        if(JSON.stringify(ids)!==JSON.stringify(original))delta[k]=ids;
      }else if(fd.has(k)){
        const v=fd.get(k).trim();if(v!==String(i[k]??'').trim())delta[k]=v||null;
      }
    }
    const cleared={};
    if(Object.keys(delta).length&&i.summary&&!('summary' in delta))cleared.summary=null;
    if(('start_date' in delta||'end_date' in delta)&&i.dates_text&&!('dates_text' in delta))cleared.dates_text=null;
    $('#deltaPreview').innerHTML=differences(i,delta)+(Object.keys(cleared).length?`<p class="muted">Pour éviter les contradictions, le texte inchangé sera retiré et conservé dans l’historique. Vous pouvez le mettre à jour maintenant.</p>${differences(i,cleared)}`:'');
    return delta;
  }
  form.oninput=read;
  form.onsubmit=e=>{
    e.preventDefault();const patch=read(),evidence=form.elements.proof.value.trim(),reason=form.elements.reason.value.trim();
    if(!Object.keys(patch).length||!safeUrl(evidence)||!reason){form.querySelector('.err').textContent='Modifiez au moins un champ et indiquez le motif avec une preuve HTTPS.';return}
    const approve=e.submitter?.value==='ok';
    mutate(i,'correct_item',{p_item:i.id,p_version:i.version,p_patch:patch,p_reason:reason,p_evidence:evidence,p_request:uuid(),p_validate:approve},approve?'Corrigée et validée':'Correction enregistrée',e.submitter);
  };
}
function linkFact(id){
  const i=items.find(x=>x.id===id);if(!i||!canDecide())return;
  const choices=items.filter(s=>s.id!==id&&s.status==='todo'&&s.merged_into==null&&!items.some(z=>z.merged_into===s.id)&&!openReqs().some(r=>r.item_id===s.id)&&!flagged(s)&&(s.kind==='marche')===(i.kind==='marche'));
  const same=s=>Number(s.artist_ids?.some(id=>i.artist_ids?.includes(id)))||0;
  choices.sort((a,b)=>same(b)-same(a));
  dlg(`<h2 id="dlgTitle">Regrouper les sources</h2><p>Fiche conservée · <b>${esc(i.title)}</b></p><p>Ne rattachez que les sources du même événement. Chaque article reste consultable et peut être détaché.</p>${choices.length?`<form id="attach"><label>Autre information à traiter<select name="child" required><option value="">Choisir une source</option>${choices.map(s=>`<option value="${s.id}">${esc([s.artist_names?.join(', '),s.title,s.source,s.city,datesOf(s)].filter(Boolean).join(' · '))}</option>`).join('')}</select></label><div id="linkedPreview"></div><label>Pourquoi s’agit-il du même événement ?<input name="reason" required></label><p class="err" role="alert"></p><button type="submit" class="button dark">Rattacher cette source</button></form>`:'<p class="muted">Aucune autre source à traiter et sans demande ouverte.</p>'}`);
  const f=$('#attach');if(!f)return;
  const child=()=>choices.find(x=>x.id===Number(f.elements.child.value));
  f.onchange=()=>{const s=child();$('#linkedPreview').innerHTML=s?`<p>${esc(s.title)} · ${esc(whereOf(s))}</p>${sourceLink(s)}`:''};
  f.onsubmit=e=>{e.preventDefault();const s=child();if(!s)return;
    mutate(i,'link_items',{p_item:id,p_source:s.id,p_version:i.version,p_source_version:s.version,p_reason:f.elements.reason.value.trim()},'Source rattachée',e.submitter)};
}

/* ===== Journal ===== */
async function openJournal(){
  dlg('<h2 id="dlgTitle">Journal des décisions</h2><p class="muted">Chargement…</p>');
  const r=await sb.from('decisions').select('*').order('id',{ascending:false}).limit(80);
  if(r.error){$('#panel').innerHTML='<h2 id="dlgTitle">Journal des décisions</h2><p class="err">'+esc(r.error.message)+'</p>';return}
  decisionsLog=r.data;
  const t=id=>{const i=items.find(x=>x.id===id);return i?`${(i.artist_names||[]).join(', ')} · ${i.title}`:'Information #'+id};
  $('#panel').innerHTML=`<h2 id="dlgTitle">Journal des décisions</h2>${decisionsLog.length?'':'<p class="muted">Aucune décision enregistrée depuis la mise en place du journal détaillé.</p>'}`+decisionsLog.map(d=>`<div class="entry"><p><b>${esc(ST[d.status]||d.status)}</b>${d.previous_status?` <span class="muted">(avant : ${esc(ST[d.previous_status]||d.previous_status)})</span>`:''} · ${esc(who(d.by_email))} · ${esc(frWhen(d.at))}</p><p>${esc(t(d.item_id))}</p>${d.comment?`<p class="muted">${esc(d.comment)}</p>`:''}${d.undone_by?'<p class="muted">Annulée</p>':(canDecide()&&d.previous_status?`<div><button class="link" data-undo="${d.id}">Annuler cette décision</button></div>`:'')}</div>`).join('');
}

/* ===== Dialogues ===== */
function dlg(html){$('#panel').innerHTML=html;const d=$('#dialog');if(!d.open){d._ret=document.activeElement;d.showModal()}}
function closeDlg(){stopMic();const d=$('#dialog');if(d.open)d.close()}
$('#dialog').addEventListener('close',()=>{stopMic();const r=$('#dialog')._ret;if(r&&r.isConnected)r.focus()});
function alertDlg(t,m){dlg(`<h2 id="dlgTitle">${esc(t)}</h2><p>${esc(m)}</p><div class="actions"><button class="button" data-act="close">Fermer</button></div>`)}
function openHelp(){
  dlg(`<h2 id="dlgTitle">Mode d’emploi</h2>
  <p><b>Valider</b> confirme le fait. <b>À corriger</b> demande le point à vérifier, et peut le confier à un membre de l’équipe. <b>Écarter</b> reste réversible : « Annuler » juste après, ou depuis le Journal.</p>
  <p>Le bouton <b>+ Noter</b> sert à dicter ou taper une info entendue (par exemple de Cécile) : Claude la vérifie et la range dans le bulletin.</p>
  <p>Les informations de <b>marché</b> restent internes : elles n’entrent jamais dans une fiche site ni dans la newsletter.</p>
  <h3>Raccourcis clavier (facultatifs)</h3>
  <label class="chk"><input type="checkbox" id="keysOn"${keys?' checked':''}> Activer les raccourcis à une lettre</label>
  <ul><li><kbd>J</kbd> / <kbd>K</kbd> information suivante / précédente</li><li><kbd>S</kbd> ouvrir la source</li><li><kbd>V</kbd> valider · <kbd>C</kbd> à corriger · <kbd>E</kbd> écarter</li><li><kbd>Z</kbd> annuler la dernière décision · <kbd>Échap</kbd> fermer</li></ul>
  <small>Les raccourcis sont inactifs pendant la saisie, la dictée et dans les fenêtres.</small>`);
  $('#keysOn').onchange=e=>{keys=e.target.checked;localStorage.setItem('veille-raccourcis',keys?'1':'0');live(keys?'Raccourcis activés':'Raccourcis désactivés')};
}
function openMenu(){
  dlg(`<h2 id="dlgTitle">${esc(who(me))}</h2><p class="muted">${esc(me)} · ${esc({admin:'administration',equipe:'équipe',lecture:'lecture seule'}[role]||'accès non reconnu')}</p>
  <div class="menu"><button data-act="marks">À reprendre pour moi · ${marks.size}</button><button data-act="journal">Journal des décisions</button><button data-act="help">Mode d’emploi et raccourcis</button>${visibleViews().map(([k,l])=>`<button data-view="${k}">${l}</button>`).join('')}<button data-act="logout">Se déconnecter</button></div>`);
}
async function toggleMark(id,b){
  const saved=marks.has(id);b.disabled=true;
  const q=sb.from('item_marks'),r=await (saved?q.delete().eq('item_id',id):q.insert({item_id:id}));
  if(r.error&&r.error.code!=='23505'){b.disabled=false;return alertDlg('Repère non enregistré',errMsg(r.error))}
  if(saved)marks.delete(id);else marks.add(id);
  render();live(saved?'Repère retiré':'Ajouté à mes repères personnels');
  document.querySelector('[data-mark="'+id+'"]')?.focus({preventScroll:true});
}
function openMarks(){
  const marked=items.filter(i=>marks.has(i.id));
  dlg(`<h2 id="dlgTitle">À reprendre pour moi</h2><p class="muted">Ces repères sont privés et ne changent aucune décision.</p>${marked.map(i=>`<div class="entry"><b>${esc(i.artist_names?.join(', '))}</b><p>${esc(i.title)} · ${esc(frShort(i.d))}</p><button class="link" data-goitem="${i.id}">Ouvrir le dossier</button></div>`).join('')||'<p>Aucun repère pour le moment.</p>'}`);
}
function zoomImage(id){
  const i=items.find(x=>x.id===id),u=safeUrl(i?.image_url);if(!u)return;
  dlg(`<h2 id="dlgTitle">${esc(i.title)}</h2><img class="largePreview" src="${esc(u)}" referrerpolicy="no-referrer" alt="Illustration fournie par la source"><p>${sourceLink(i)}</p>`);
}
function openCollect(){
  const d=digest&&digest.data||{};const s=d.stats||{};
  if(!digest)return alertDlg('Collecte','Aucun relevé disponible.');
  dlg(`<h2 id="dlgTitle">Collecte du ${esc(frDate(digest&&digest.d))}</h2>${d.headline?`<p>${esc(d.headline)}</p>`:''}${(d.points||[]).length?`<ul>${d.points.map(p=>`<li>${esc(p)}</li>`).join('')}</ul>`:''}
  <p class="muted">${['nouveaux','deja_sur_site','artistes_avec_actu','sources_ok','sources_ko'].filter(k=>s[k]!=null).map(k=>({nouveaux:'nouveaux',deja_sur_site:'déjà sur le site',artistes_avec_actu:'artistes concernés',sources_ok:'sources lues',sources_ko:'sources en échec'})[k]+' : '+s[k]).join(' · ')}</p>${d.sources_note?`<small>${esc(d.sources_note)}</small>`:''}
  <p class="muted">${lastComplete?'Dernière collecte complète documentée le '+esc(frDate(lastComplete.d)):'Aucune collecte complète attestée dans les trente derniers relevés.'}</p>
  ${sources?.some(x=>x.last_error)?'<h3>Dernières erreurs connues</h3>'+sources.filter(x=>x.last_error).map(x=>`<p>${esc(x.name)} · ${esc(x.last_error)}${x.last_ok_at?' · dernière réussite le '+esc(frWhen(x.last_ok_at)):''}</p>`).join(''):''}
  <small>Comparaison au site : rubriques Actualités (${siteEv.filter(e=>e.section!=='presse').length} relevées) et Presse (${siteEv.filter(e=>e.section==='presse').length} articles relevés). Pour chaque info validée, Claude propose aussi la ligne à ajouter au CV (vue Fiches site).</small>`);
}
function openOnline(){
  const l=items.filter(i=>i.comparison_state==='déjà en ligne');
  dlg(`<h2 id="dlgTitle">Déjà en ligne</h2><p class="muted">Infos trouvées par la collecte mais déjà publiées sur le site (Actualités ou Presse) : elles ne vont pas dans le tri.</p>${l.map(i=>`<div class="entry"><p><b>${esc((i.artist_names||[]).join(', '))}</b> · ${esc(i.title)}</p><button class="link" data-goitem="${i.id}">Consulter la fiche</button>${safeUrl(i.site_match_url)?`<p><a href="${esc(i.site_match_url)}" target="_blank" rel="noopener">Voir sur le site</a></p>`:''}</div>`).join('')}`);
}

/* ===== Dictée ===== */
let rec=null,recOn=false;
function stopMic(){if(rec&&recOn)try{rec.stop()}catch(e){}}
function setupMic(ta,b,m,key){
  if(!ta||!b)return;
  if(key){if(!ta.value)ta.value=localStorage.getItem(key)||'';ta.addEventListener('input',()=>localStorage.setItem(key,ta.value))}
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){b.hidden=true;if(m)m.textContent='Pour dicter, utilisez le micro du clavier de votre téléphone.';return}
  b.onclick=()=>{
    if(recOn){rec.stop();return}
    rec=new SR();rec.lang='fr-FR';rec.continuous=true;rec.interimResults=true;
    const base=ta.value?ta.value.replace(/\s*$/,' '):'';let fin='';
    rec.onresult=e=>{let tmp='';for(let k=e.resultIndex;k<e.results.length;k++){const t=e.results[k][0].transcript;if(e.results[k].isFinal)fin+=t;else tmp+=t}
      ta.value=base+fin+tmp;ta.dispatchEvent(new Event('input'))};
    rec.onstart=()=>{recOn=true;b.setAttribute('aria-pressed','true');b.textContent='Arrêter la dictée';if(m)m.textContent='Je vous écoute…'};
    rec.onend=()=>{recOn=false;b.setAttribute('aria-pressed','false');b.textContent='Dicter';if(m)m.textContent='Relisez, puis enregistrez.'};
    rec.onerror=e=>{if(m)m.textContent=e.error==='not-allowed'?'Le navigateur bloque le micro : autorisez-le, ou utilisez le micro du clavier.':'Dictée interrompue ('+e.error+').'};
    rec.start();
  };
}

/* ===== Notes ===== */
const NOTE_ST={'nouvelle':'En attente de relecture','relue':'Relue par Claude','à préciser':'À préciser','écartée':'Écartée par Claude'};
function viewNotes(){
  return `<form class="card noteform" id="noteForm">
    <label>Qu’avez-vous appris ?<textarea id="nt" placeholder="Ex. : Cécile m’a dit qu’Aboudia expose au Musée des Civilisations noires en mars, à confirmer."></textarea></label>
    <div class="btns"><button type="button" class="button mic" id="mic" aria-pressed="false">Dicter</button><span class="muted" id="micMsg"></span></div>
    <div class="two"><label>Qui vous l’a dit ? (facultatif)<input id="nf" list="people" placeholder="Cécile, une liaison, un vernissage…"><datalist id="people">${PEOPLE.map(p=>`<option value="${esc(p)}">`).join('')}</datalist></label>
    <label>Artiste (facultatif)<select id="na"><option value="">Claude le trouvera</option>${artists.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select></label></div>
    <div class="btns"><button class="button dark" type="submit"${canDecide()?'':' disabled'}>Enregistrer la note</button><span class="muted" id="noteMsg" role="status"></span></div>
  </form>
  <h2 class="subhead">Notes de l’équipe</h2>
  ${notes.slice(0,80).map(n=>{const r=n.ai_reading||{};const mine=n.author===me&&n.status==='nouvelle';
    return `<article class="card"><div class="meta"><span class="tag${n.status==='relue'?' strong':n.status==='à préciser'?' warn':''}">${esc(NOTE_ST[n.status]||n.status)}</span><span>${esc(who(n.author))} · ${esc(frWhen(n.created_at))}</span>${n.heard_from?`<span>Entendu de ${esc(n.heard_from)}</span>`:''}${(n.artist_ids||[]).map(id=>`<span class="who">${esc((artists.find(a=>a.id===id)||{}).name||'')}</span>`).join('')}</div>
    <p>« ${esc(n.text)} »</p>
    ${n.ai_reading?`<div class="note"><b>Lecture de Claude :</b> ${esc([r.artist,r.title,[r.venue,r.city,r.country].filter(Boolean).join(', '),r.dates].filter(Boolean).join(' · '))}</div>`:''}
    ${n.ai_comment?`<p class="muted">${esc(n.ai_comment)}</p>`:''}
    <div class="btns">${n.item_id?`<button class="link" data-goitem="${n.item_id}">Voir l’info dans le bulletin</button>`:''}${mine?`<button class="link" data-delnote="${n.id}">Supprimer</button><span class="state">Claude la relira à sa prochaine relecture.</span>`:''}</div></article>`}).join('')||'<p class="muted">Aucune note pour l’instant.</p>'}`;
}
async function saveNote(){
  const text=$('#nt').value.trim();if(!text){$('#noteMsg').textContent='La note est vide.';$('#nt').focus();return}
  stopMic();const a=$('#na').value,b=$('#noteForm [type=submit]');b.disabled=true;$('#noteMsg').textContent='Enregistrement…';
  const r=await sb.from('notes').insert({text,heard_from:$('#nf').value.trim()||null,artist_ids:a?[+a]:[]}).select().single();
  b.disabled=false;
  if(r.error){$('#noteMsg').textContent='Non enregistrée : '+r.error.message+'. Le texte est gardé sur cet appareil.';return}
  localStorage.removeItem('veille-note-brouillon');notes.unshift(r.data);$('#nt').value='';render();
  $('#noteMsg').textContent='Note enregistrée. Claude la relira et dira ce qu’il en fait.';live('Note enregistrée');
}

/* ===== Demandes ===== */
const isClaude=r=>String(r.assigned_to||'').toLowerCase()==='claude';
function claudeState(r){
  if(!isClaude(r)||r.status!=='ouverte')return '';
  return `<p class="state">${r.picked_at?'Claude y travaille depuis '+esc(frWhen(r.picked_at))+'.':'Claude la traitera à son prochain passage.'} Sa réponse arrivera dans « Réponses à relire », avec le lien de preuve et la correction proposée.</p>`;
}
function viewDemandes(){
  const returned=requests.filter(r=>r.status==='répondue'&&r.asked_by===me);
  const mine=requests.filter(r=>r.assigned_to===me&&r.status==='ouverte'),asked=requests.filter(r=>r.asked_by===me&&r.status==='ouverte'&&r.assigned_to!==me),others=requests.filter(r=>r.status!=='close'&&r.assigned_to!==me&&r.asked_by!==me);
  const t=id=>{const i=items.find(x=>x.id===id);return i?`<b>${esc((i.artist_names||[]).join(', '))}</b> · ${esc(i.title)}`:'Information #'+id};
  const card=(r,reply)=>`<article class="card"><div class="meta"><span class="tag${r.status==='répondue'?' strong':''}">${r.status==='ouverte'?'Ouverte':'Réponse à relire'}</span><span>De ${esc(who(r.asked_by))} à ${esc(who(r.assigned_to))} · ${esc(frWhen(r.asked_at))}</span></div>
    <p>${t(r.item_id)}</p>${claudeState(r)}<div class="note"><b>Question :</b> ${esc(r.question)}</div>
    ${r.reply?`<div class="note"><b>Réponse :</b> ${esc(r.reply)}${safeUrl(r.reply_url)?` · <a href="${esc(r.reply_url)}" target="_blank" rel="noopener">preuve</a>`:''}</div>`:''}
    ${reply?`<form class="two" data-reply="${r.id}"><label>Votre réponse<textarea name="reply" required></textarea></label><label>Lien de preuve (https://…)<input name="url" type="url" placeholder="https://"></label><div class="btns"><button class="button dark" type="submit">Envoyer la réponse</button><span class="err" role="alert"></span></div></form>`:''}
    <div class="btns"><button class="link" data-goitem="${r.item_id}">Ouvrir l’information</button></div></article>`;
  return `<h2 class="subhead">Réponses à relire · ${returned.length}</h2>${returned.map(r=>card(r,false)).join('')||'<p class="muted">Aucune réponse à relire.</p>'}
  <h2 class="subhead">À moi de répondre · ${mine.length}</h2>${mine.map(r=>card(r,canDecide())).join('')||'<p class="muted">Aucune demande ne vous attend.</p>'}
  <h2 class="subhead">Demandes que j’ai faites · ${asked.length}</h2>${asked.map(r=>card(r,false)).join('')||'<p class="muted">Aucune.</p>'}
  ${others.length?`<h2 class="subhead">Autres demandes ouvertes · ${others.length}</h2>${others.map(r=>card(r,role==='admin'&&r.status==='ouverte')).join('')}`:''}`;
}

/* ===== Artistes et agenda ===== */
const {viewArtistes,viewAgenda}=createArtists({
  get artists(){return artists},get items(){return items},get siteEv(){return siteEv},get requests(){return requests},
  get team(){return team},get notes(){return notes},get sources(){return sources},get outputs(){return editions},
  esc,safeUrl,sourceLink,dayAbj,frShort,frDate,frWhen,addDays,fmt,whereOf,who,render,kind:KIND,statuses:ST
});

/* ===== Newsletter ===== */
let pool=[],poolKey='';
const curNl=()=>nls.find(n=>n.status!=='envoyée');
function viewNewsletter(){
  const cur=curNl(),today=dayAbj();
  const sent=nls.filter(n=>n.status==='envoyée');
  const archive=sent.length?`<h2 class="subhead">Numéros marqués envoyés</h2>`+sent.map(n=>`<article class="card"><div class="meta"><span class="who">Newsletter du ${esc(frDate(n.issue_date))}</span><span>${nlItems.filter(x=>x.newsletter_id===n.id).length} sujet(s)</span><span>Période ${esc(frShort(n.period_start))} – ${esc(frShort(addDays(n.period_end||n.issue_date,-1)))}</span></div></article>`).join(''):'';
  if(!cur)return `<article class="card"><h3>Préparer le prochain numéro</h3><p class="muted">Indiquez la date d’envoi prévue et la période de validation couverte (heure d’Abidjan).</p>
    <form id="nlNewForm" class="two"><label>Date d’envoi prévue<input type="date" id="nlDate" value="${addDays(today,(5-new Date(today+'T12:00:00Z').getUTCDay()+7)%7||7)}"></label>
    <label>Faits validés à partir du<input type="date" id="nlFrom" value="${addDays(today,-6)}"></label>
    <label>jusqu’au (inclus)<input type="date" id="nlTo" value="${today}"></label><div class="btns"><button class="button dark" type="submit"${canDecide()?'':' disabled'}>Commencer le numéro</button></div></form></article>${archive}`;
  const inCur=nlItems.filter(x=>x.newsletter_id===cur.id).sort((a,b)=>a.position-b.position);
  const it=id=>items.find(i=>i.id===id&&editorial(i))||{title:'Information indisponible',artist_names:[]};
  const bad=id=>{const i=items.find(x=>x.id===id);return !i||!editorial(i)};
  const ready=cur.prepared_revision!=null&&cur.prepared_revision===cur.edition_revision&&cur.prepared_at&&cur.dossier&&inCur.length&&!inCur.some(x=>bad(x.item_id));
  const phase=ready?'Préparé le '+frWhen(cur.prepared_at):cur.edition_started_at?'Travail commencé le '+frWhen(cur.edition_started_at):cur.requested_at?'Demandé le '+frWhen(cur.requested_at)+' · en attente':cur.dossier||cur.edition_revision>1?'Dossier à préparer pour la sélection actuelle':'Aucun dossier demandé';
  return `<article class="card"><div class="meta"><span class="who">Newsletter du ${esc(frDate(cur.issue_date))}</span><span>Faits validés du ${esc(frDate(cur.period_start))} au ${esc(frDate(addDays(cur.period_end,-1)))} inclus (heure d’Abidjan)</span></div>
    <h3>Sélection · ${inCur.length}</h3>
    ${inCur.length?`<ol class="basket">${inCur.map((x,k)=>{const i=it(x.item_id);return `<li data-nli="${x.item_id}"><div><b>${cur.main_item_id===x.item_id?'À la une · ':''}${esc((i.artist_names||[]).join(', '))}</b> — ${esc(i.title)}${bad(x.item_id)?' <span class="tag warn">exclue à la copie</span>':''}</div>
      <div class="mini"><button type="button" data-mv="-1" aria-label="Monter"${k?'':' disabled'}>↑</button><button type="button" data-mv="1" aria-label="Descendre"${k<inCur.length-1?'':' disabled'}>↓</button><button type="button" data-star aria-pressed="${cur.main_item_id===x.item_id}" aria-label="Mettre à la une">★</button><button type="button" data-rm aria-label="Retirer de la sélection">✕</button></div></li>`}).join('')}</ol>`:'<p class="muted">Ajoutez des faits depuis la liste ci-dessous.</p>'}
    <div class="btns"><button class="button dark" data-act="nlCopy"${inCur.length?'':' disabled'}>Copier la sélection</button><span class="muted">Artiste, titre, lieu, dates et lien. Aucun commentaire interne.</span></div>
    <div id="nlOut"></div>
  </article>
  <article class="card"><h3>Dossier préparé par Claude (facultatif)</h3>
    <label>Vos consignes pour ce numéro<textarea id="nlNote">${esc(cur.editor_note)}</textarea></label>
    <label class="chk"><input type="checkbox" id="nlDraft"${cur.want_draft?' checked':''}> Je veux aussi un squelette de brouillon, que je réécris</label>
    <div class="btns"><button class="button" data-act="nlAsk"${inCur.length&&canDecide()?'':' disabled'}>${cur.dossier?'Refaire le dossier':'Demander le dossier'}</button><span class="state">${esc(phase)}</span></div>
    ${ready?`<div class="copybox" id="dos">${esc(cur.dossier)}</div><div class="btns"><button class="button" data-copy="dos">Copier le dossier</button></div>`:''}
    ${ready&&cur.draft?`<div class="copybox" id="drf">${esc(cur.draft)}</div><div class="btns"><button class="button" data-copy="drf">Copier le squelette</button></div>`:''}
    <div class="btns"><button class="link" data-act="nlSent">Marquer ce numéro comme envoyé</button><span class="state">Copier ne vaut pas envoi : c’est vous qui le confirmez.</span></div>
  </article>
  <h2 class="subhead">Faits validés sur la période</h2><div id="poolList"><p class="muted">Chargement…</p></div>${archive}`;
}
async function refreshPool(){
  const cur=curNl();if(!cur||!$('#poolList'))return;
  const key=cur.period_start+'|'+cur.period_end;
  if(key!==poolKey){const r=await sb.rpc('newsletter_pool',{p_from:cur.period_start,p_to:cur.period_end});
    if(r.error){$('#poolList').innerHTML='<p class="err">'+esc(r.error.message)+'</p>';return}pool=r.data;poolKey=key}
  if(!$('#poolList')||curNl()?.id!==cur.id)return;
  const inCur=new Set(nlItems.filter(x=>x.newsletter_id===cur.id).map(x=>x.item_id));
  const sentIds=new Set(nlItems.filter(x=>nls.some(n=>n.id===x.newsletter_id&&n.status==='envoyée')).map(x=>x.item_id));
  const list=pool.filter(p=>!inCur.has(p.id)&&p.kind!=='marche'&&!items.some(i=>i.id===p.id&&!editorial(i)));
  $('#poolList').innerHTML=list.map(p=>`<div class="row"><div class="rowtext"><b>${esc((p.artist_names||[]).join(', '))}</b><span>${esc(p.title)} · validé le ${esc(frShort(p.validated_on))}${sentIds.has(p.id)?' · déjà dans un numéro envoyé':''}</span></div><button class="button" data-nladd="${p.id}"${canDecide()?'':' disabled'}>Ajouter</button></div>`).join('')||'<p class="muted">Aucun autre fait validé sur cette période. Les informations de marché n’apparaissent jamais ici.</p>';
}
async function nlDo(fn){const r=await fn();if(r&&r.error)alertDlg('Non enregistré',r.error.message);await loadNl();render()}

/* ===== Fiches site ===== */
const {viewFiches,refreshFiches,copyNewsletter,outputs}=createEdition({sb,esc,canDecide,copyText,frWhen,who,live,alertDlg,onSync(rows){editions=rows},async confirmed(){await loadNl()}});

/* ===== Règles ===== */
function viewRegles(){
  return `<form class="card" id="ruleForm"><label>Nouvelle règle<textarea id="rt" placeholder="Ex. : expo dans une autre galerie, ne remonter que les expositions personnelles."></textarea></label><div class="btns"><button class="button dark" type="submit"${canDecide()?'':' disabled'}>Ajouter la règle</button></div></form>
  ${rules.map(r=>`<article class="card" data-rule="${r.id}"><p>${esc(r.text)}</p><div class="btns"><label class="chk"><input type="checkbox" data-toggle${r.active?' checked':''}${canDecide()?'':' disabled'}> Active</label><span class="state">${esc(who(r.created_by))} · ${esc(frDate(r.created_at))}</span>${canDecide()?`<button class="link" data-delrule="${r.id}">Supprimer</button>`:''}</div></article>`).join('')}`;
}

/* ===== Aperçu et lecture ===== */
function previewInner(i,full){
  const a=i.apercu||{},u=safeUrl(i.image_url),src=safeUrl(i.url);
  return `${u?`<img class="pvImg" src="${esc(u)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:''}
    <p class="type">${esc(a.site||i.source||'')}${a.recupere_le?' · relevé le '+esc(frDate(a.recupere_le)):''}</p>
    <${full?'h2 id="dlgTitle"':'p class="pvTitle"'}>${esc(a.titre||i.title)}</${full?'h2':'p'}>
    ${(a.points||[]).length?`<ul class="pvPoints">${a.points.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:`<p>${esc(i.summary||'')}</p>`}
    ${a.extrait?`<blockquote class="quote" lang="en">${esc(a.extrait)}<span>Extrait de la source</span></blockquote>`:''}`;
}
let pvT=null,pvFor=null;
function showPreview(link){
  const i=items.find(x=>x.id==link.dataset.src);if(!i||!i.apercu)return;
  const pv=$('#pv');pv.innerHTML=previewInner(i,false)+`<div class="btns"><button class="button dark" data-read="${i.id}">Lire dans l’appli</button>${safeUrl(i.url)?`<a class="button" href="${esc(i.url)}" target="_blank" rel="noopener">Ouvrir la source${icon('arrow')}</a>`:''}</div>`;
  pv.hidden=false;pvFor=link;
  const r=link.getBoundingClientRect(),w=Math.min(380,innerWidth-24);pv.style.width=w+'px';
  let left=Math.min(Math.max(12,r.left),innerWidth-w-12);pv.style.left=(left+scrollX)+'px';
  const h=pv.offsetHeight;let top=r.bottom+8;if(top+h>innerHeight-8&&r.top-h-8>8)top=r.top-h-8;pv.style.top=(top+scrollY)+'px';
}
function hidePreview(){const pv=$('#pv');if(pv){pv.hidden=true;pvFor=null}}
function openReader(id){
  hidePreview();const i=items.find(x=>x.id==id);if(!i)return;
  dlg(`<div class="reader">${previewInner(i,true)}
    <p class="seen">${esc((i.artist_names||[]).join(', '))} · ${esc(KIND[i.kind]||i.kind)}${i.kind==='marche'?' · information interne':''}</p>
    <div class="actions btns">${safeUrl(i.url)?`<a class="button dark" href="${esc(i.url)}" target="_blank" rel="noopener">Lire l’article complet${icon('arrow')}</a>`:''}<button class="button" data-act="close">Fermer</button></div>
    <small>L’aperçu reprend les points utiles et un court extrait relevés par Claude. La plupart des sites interdisent l’affichage de leurs pages à l’intérieur d’une autre appli ; l’article complet s’ouvre donc sur son site.</small></div>`);
}
document.addEventListener('pointerover',e=>{
  if(e.pointerType!=='mouse')return;
  const a=e.target.closest('a[data-src]');
  if(a){clearTimeout(pvT);if(pvFor!==a)pvT=setTimeout(()=>showPreview(a),350);return}
  if(e.target.closest('#pv')){clearTimeout(pvT);return}
  if(pvFor){clearTimeout(pvT);pvT=setTimeout(hidePreview,250)}
});
document.addEventListener('focusin',e=>{const a=e.target.closest&&e.target.closest('a[data-src]');if(a&&a.matches(':focus-visible'))showPreview(a)});
window.addEventListener('scroll',()=>{if(pvFor)hidePreview()},{passive:true});

/* ===== Contacts presse ===== */
const {viewContacts,refreshContacts}=createContacts({sb,esc,canDecide,live,dlg,closeDlg,frDate,safeUrl,get artists(){return artists}});

/* ===== Artistes et sources (référentiels) ===== */
let refs={tab:'artists',artists:[],sources:[],venues:[],journal:[],q:''};
const SRC_KIND={media:'Média',site_artiste:'Site d’artiste',institution:'Institution',site_galerie:'Site de la galerie',recherche:'Recherche web',rss_alerte:'Alerte ou flux',instagram:'Instagram',liaison:'Artist liaison'};
const SRC_ST=['lisible','à tester','en pause','illisible'],FREQ=['quotidienne','hebdomadaire','mensuelle'];
const V_KIND=['musée','centre d\'art','fondation','biennale','foire','galerie','festival','agenda','autre'];
const TIER={1:'Majeur',2:'Important',3:'Secondaire'};
const artistName=id=>(refs.artists.find(a=>a.id==id)||artists.find(a=>a.id==id)||{}).name||'';
async function refreshRefs(){
  const q=await Promise.all([sb.from('artists').select('*').order('name'),sb.from('sources').select('*').order('kind').order('name'),sb.from('venues').select('*').order('tier').order('name'),sb.from('ref_journal').select('*').order('id',{ascending:false}).limit(60)]);
  const bad=q.find(r=>r.error);if(bad){$('#refBody').innerHTML='<p class="err">Chargement impossible : '+esc(bad.error.message)+'</p>';return}
  [refs.artists,refs.sources,refs.venues,refs.journal]=q.map(r=>r.data||[]);renderRefBody();
}
function viewRefs(){
  const T=[['artists','Artistes'],['sources','Sources et médias'],['venues','Lieux suivis'],['journal','Historique']];
  return `<p class="muted">Ce que la veille lit chaque jour. Une modification ici est prise en compte dès la collecte suivante, et chaque changement est gardé dans l’historique.</p>
  <div class="seg" role="group" aria-label="Référentiel">${T.map(([k,l])=>`<button data-reftab="${k}" aria-pressed="${refs.tab===k}">${l}</button>`).join('')}</div>
  <div class="refbar"><label class="grow"><span class="sr">Rechercher</span><input id="refQ" type="search" placeholder="Rechercher" value="${esc(refs.q)}"></label>${canDecide()&&refs.tab!=='journal'?`<button class="button dark" data-refedit="new">${icon('plus')}Ajouter</button>`:''}</div>
  <div id="refBody" aria-live="polite"><p class="muted">Chargement…</p></div>`;
}
function hit(o){const q=refs.q.trim().toLowerCase();return !q||JSON.stringify(o).toLowerCase().includes(q)}
function lk(u,label){const s=safeUrl(u);return s?`<a href="${esc(s)}" target="_blank" rel="noopener">${esc(label||new URL(s).hostname.replace(/^www\./,''))}</a>`:''}
function igLink(v){if(!v)return '';const h=String(v).replace(/^https?:\/\/(www\.)?instagram\.com\//,'').replace(/[@\/]/g,'');return h?`<a href="https://www.instagram.com/${esc(encodeURIComponent(h))}/" target="_blank" rel="noopener">@${esc(h)}</a>`:''}
function renderRefBody(){
  const el=$('#refBody');if(!el)return;const ed=canDecide();let h='';
  if(refs.tab==='artists'){const l=refs.artists.filter(hit);
    h=l.map(a=>`<article class="refrow${a.active?'':' off'}"><div><b>${esc(a.name)}</b><span class="meta"><span class="tag">${a.grp==='collaboration'?'Collaboration':'Galerie'}</span>${a.active?'':'<span class="tag warn">Archivé</span>'}${a.liaison?`<span>Liaison : ${esc(a.liaison)}</span>`:''}</span>
      <span class="meta">${lk(a.page_fr,'Page galerie')}${lk(a.cv_url,'CV'+(a.cv_maj?' ('+a.cv_maj+')':''))}${lk(a.website,'Site')}${igLink(a.instagram)}${(a.aliases||[]).length?`<span>Aussi écrit : ${esc(a.aliases.join(', '))}</span>`:''}${(a.negative_terms||[]).length?`<span>À exclure : ${esc(a.negative_terms.join(', '))}</span>`:''}</span>
      ${a.note?`<span class="meta">${esc(a.note)}</span>`:''}</div>${ed?`<button class="link" data-refedit="${a.id}">Modifier</button>`:''}</article>`).join('');
    h=`<p class="state">${l.length} artiste${l.length>1?'s':''}</p>`+h;}
  if(refs.tab==='sources'){const l=refs.sources.filter(hit);const g={};l.forEach(s=>(g[s.kind]=g[s.kind]||[]).push(s));
    h=Object.keys(g).map(k=>`<h3 class="subhead">${esc(SRC_KIND[k]||k)} · ${g[k].length}</h3>`+g[k].map(s=>`<article class="refrow"><div><b>${esc(s.name)}</b><span class="meta">${lk(s.url)}${s.artist_id?`<span>${esc(artistName(s.artist_id))}</span>`:''}<span class="tag${s.status==='lisible'?'':' warn'}">${esc(s.status)}</span><span>${esc(s.frequency)}</span>${s.last_ok_at?`<span>lue le ${esc(frWhen(s.last_ok_at))}</span>`:''}</span>${s.note?`<span class="meta">${esc(s.note)}</span>`:''}${s.last_error?`<span class="meta err">${esc(s.last_error)}</span>`:''}</div>${ed?`<button class="link" data-refedit="${s.id}">Modifier</button>`:''}</article>`).join('')).join('')||'<p class="muted">Aucune source.</p>';}
  if(refs.tab==='venues'){const l=refs.venues.filter(hit);
    h=`<p class="state">${l.length} lieu${l.length>1?'x':''} · le niveau aide à classer les infos (majeur = remonte en premier)</p>`+l.map(v=>`<article class="refrow"><div><b>${esc(v.name)}</b><span class="meta"><span class="tag${v.tier==1?' strong':''}">${esc(TIER[v.tier]||v.tier)}</span><span>${esc([v.city,v.country].filter(Boolean).join(', '))}</span><span>${esc(v.kind)}</span>${lk(v.url)}</span>${(v.artist_ids||[]).length?`<span class="meta">${esc(v.artist_ids.map(artistName).filter(Boolean).join(', '))}</span>`:''}</div>${ed?`<button class="link" data-refedit="${v.id}">Modifier</button>`:''}</article>`).join('');}
  if(refs.tab==='journal'){const TB={artists:'Artiste',sources:'Source',venues:'Lieu'};
    h=refs.journal.filter(hit).map(j=>{const o=j.apres||j.avant||{};const ch=j.avant&&j.apres?Object.keys(j.apres).filter(k=>JSON.stringify(j.apres[k])!==JSON.stringify(j.avant[k])):[];
      return `<div class="entry"><span class="meta"><b class="who">${esc(who(j.author))}</b><span>${esc(frWhen(j.at))}</span><span class="tag">${esc(j.action)}</span></span><span>${esc(TB[j.tbl]||j.tbl)} : ${esc(o.name||'')}${ch.length?' · '+esc(ch.join(', ')):''}</span></div>`}).join('')||'<p class="muted">Aucun changement pour l’instant.</p>';}
  el.innerHTML=h||'<p class="muted">Rien ne correspond à la recherche.</p>';
}
const arrTxt=a=>(a||[]).join(', '),txtArr=t=>String(t||'').split(',').map(x=>x.trim()).filter(Boolean);
function openRefEdit(id){
  const nw=id==='new',t=refs.tab;let o={};
  if(!nw)o=(refs[t]||[]).find(x=>x.id==id)||{};
  const opt=(list,cur,lab=x=>x)=>list.map(x=>`<option value="${esc(x)}"${String(cur)===String(x)?' selected':''}>${esc(lab(x))}</option>`).join('');
  let f='';
  if(t==='artists')f=`<label>Nom<input name="name" required value="${esc(o.name)}"></label>
    <div class="two"><label>Groupe<select name="grp">${opt(['galerie','collaboration'],o.grp||'galerie',x=>x==='galerie'?'Artiste de la galerie':'Collaboration')}</select></label><label>Artist liaison<input name="liaison" value="${esc(o.liaison)}" list="people"></label></div>
    <label>Page sur le site de la galerie<input name="page_fr" type="url" placeholder="https://cecilefakhoury.com/artists/…" value="${esc(o.page_fr)}"></label>
    <label>CV en ligne (PDF sur le site de la galerie)${o.cv_maj?` <small class="muted">daté ${esc(o.cv_maj)}</small>`:''}<input name="cv_url" type="url" placeholder="https://cecilefakhoury.com/usr/library/documents/…" value="${esc(o.cv_url)}"></label>
    <label>Site de l’artiste<input name="website" type="url" placeholder="https://…" value="${esc(o.website)}"></label>
    <label>Instagram<input name="instagram" placeholder="@compte ou lien" value="${esc(o.instagram)}"></label>
    <label>Autres orthographes du nom<input name="aliases" placeholder="séparées par des virgules" value="${esc(arrTxt(o.aliases))}"></label>
    <label>Mots à exclure (homonymes)<input name="negative_terms" placeholder="ex. footballeur, séparés par des virgules" value="${esc(arrTxt(o.negative_terms))}"></label>
    <label>Remarque pour la veille<textarea name="note">${esc(o.note)}</textarea></label>
    ${nw?'':`<label class="chk"><input type="checkbox" name="active"${o.active!==false?' checked':''}> Suivi actif (décocher pour archiver)</label>`}`;
  if(t==='sources')f=`<label>Nom<input name="name" required value="${esc(o.name)}"></label>
    <div class="two"><label>Type<select name="kind">${opt(Object.keys(SRC_KIND),o.kind||'media',k=>SRC_KIND[k])}</select></label><label>Fréquence<select name="frequency">${opt(FREQ,o.frequency||'quotidienne')}</select></label></div>
    <label>Adresse<input name="url" type="url" placeholder="https://…" value="${esc(o.url)}"></label>
    <div class="two"><label>Artiste concerné (facultatif)<select name="artist_id"><option value="">Tous</option>${refs.artists.map(a=>`<option value="${a.id}"${o.artist_id==a.id?' selected':''}>${esc(a.name)}</option>`).join('')}</select></label><label>Statut<select name="status">${opt(SRC_ST,o.status||'à tester')}</select></label></div>
    <label>Remarque<textarea name="note">${esc(o.note)}</textarea></label>`;
  if(t==='venues')f=`<label>Nom<input name="name" required value="${esc(o.name)}"></label>
    <div class="two"><label>Ville<input name="city" value="${esc(o.city)}"></label><label>Pays<input name="country" value="${esc(o.country)}"></label></div>
    <div class="two"><label>Type<select name="kind">${opt(V_KIND,o.kind||'musée')}</select></label><label>Niveau<select name="tier">${opt([1,2,3],o.tier||2,x=>TIER[x])}</select></label></div>
    <label>Site du lieu<input name="url" type="url" placeholder="https://…" value="${esc(o.url)}"></label>
    <fieldset class="pick"><legend>Artistes liés à ce lieu</legend>${refs.artists.filter(a=>a.active).map(a=>`<label class="chk"><input type="checkbox" name="artist_ids" value="${a.id}"${(o.artist_ids||[]).includes(a.id)?' checked':''}> ${esc(a.name)}</label>`).join('')}</fieldset>
    <label>Remarque<textarea name="note">${esc(o.note)}</textarea></label>`;
  const L={artists:'artiste',sources:'source',venues:'lieu'}[t];
  dlg(`<form id="refForm" data-id="${nw?'':o.id}" novalidate><h2 id="dlgTitle">${nw?(t==='venues'?'Nouveau lieu':t==='artists'?'Nouvel artiste':'Nouvelle source'):'Modifier : '+esc(o.name)}</h2>${f}
    <datalist id="people">${PEOPLE.slice(0,5).map(p=>`<option value="${esc(p)}">`).join('')}</datalist>
    <p class="err" id="refErr" role="alert"></p>
    <div class="actions btns"><button class="button dark" type="submit">Enregistrer</button><button class="button" type="button" data-act="close">Annuler</button>${!nw&&t!=='artists'?`<button class="dis" type="button" data-refdel="${o.id}">Supprimer ce${t==='venues'?' lieu':'tte source'}</button>`:''}</div></form>`);
  $('#refForm [name=name]').focus();
}
async function saveRef(f){
  const t=refs.tab,fd=new FormData(f),p={};
  for(const [k,v] of fd.entries()){if(k==='artist_ids')(p.artist_ids=p.artist_ids||[]).push(+v);else p[k]=v}
  if(f.dataset.id)p.id=+f.dataset.id;
  if(!String(p.name||'').trim()){$('#refErr').textContent='Le nom est obligatoire.';f.name.focus();return}
  const badUrl=[...f.querySelectorAll('input[type=url]')].find(x=>x.value.trim()&&!/^https:\/\/\S+\.\S+/.test(x.value.trim()));
  if(badUrl){$('#refErr').textContent='Adresse invalide : elle doit commencer par https://';badUrl.focus();return}
  if(t==='artists'){p.aliases=txtArr(p.aliases);p.negative_terms=txtArr(p.negative_terms);if(f.dataset.id)p.active=!!f.active.checked}
  if(t==='venues'){p.artist_ids=p.artist_ids||[];p.tier=+p.tier}
  if(t==='sources')p.artist_id=p.artist_id?+p.artist_id:null;
  const fn={artists:'save_artist',sources:'save_source',venues:'save_venue'}[t];
  const btn=f.querySelector('[type=submit]');btn.disabled=true;
  const r=await sb.rpc(fn,{p});btn.disabled=false;
  if(r.error){$('#refErr').textContent='Non enregistré : '+errMsg(r.error);return}
  closeDlg();live('Enregistré');await refreshRefs();if(t==='artists')await loadAll();
}

/* ===== Équipe ===== */
let members=[];
async function refreshTeam(){const r=await sb.rpc('list_members');const el=$('#teamList');if(!el)return;
  if(r.error){el.innerHTML='<p class="err">'+esc(errMsg(r.error))+'</p>';return}members=r.data||[];
  const RL={admin:'Administrateur',equipe:'Équipe (peut décider)',lecture:'Lecture seule'};
  el.innerHTML=members.map(m=>`<article class="refrow"><div><b>${esc(m.name||m.email.split('@')[0])}</b><span class="meta"><span>${esc(m.email)}</span><span class="tag${m.role==='admin'?' strong':''}">${esc(RL[m.role]||m.role)}</span><span>${m.derniere_connexion?'dernière connexion '+esc(frWhen(m.derniere_connexion)):'jamais connecté·e'}</span></span></div>
    ${m.email!==me?`<span class="btns"><button class="link" data-medit="${esc(m.email)}">Modifier</button><button class="dis" data-mdel="${esc(m.email)}">Retirer l’accès</button></span>`:'<span class="state">Vous</span>'}</article>`).join('');
}
function viewEquipe(){
  if(role!=='admin')return '<p class="muted">Réservé aux administrateurs.</p>';
  return `<p class="muted">Créer un profil donne accès à l’appli : la personne ouvre le lien de l’appli, saisit son adresse e-mail et reçoit un lien de connexion. Aucun mot de passe.</p>
  <form class="card" id="memberForm" novalidate><h3 id="mfTitle">Créer un profil</h3>
    <div class="two"><label>Prénom<input name="name" required autocomplete="off" placeholder="Aïssata"></label><label>Adresse e-mail<input name="email" type="email" required autocomplete="off" placeholder="prenom@exemple.fr"></label></div>
    <label>Rôle<select name="role"><option value="equipe">Équipe : consulte, décide, note</option><option value="admin">Administrateur : gère aussi l’équipe</option><option value="lecture">Lecture seule</option></select></label>
    <p class="err" id="mErr" role="alert"></p><p class="state" id="mOk" role="status"></p>
    <div class="btns"><button class="button dark" type="submit">Créer le profil</button><button class="button" type="button" data-act="copyInvite">Copier un message d’invitation</button></div></form>
  <h3 class="subhead">Profils</h3><div id="teamList"><p class="muted">Chargement…</p></div>`;
}
async function saveMember(f){
  const name=f.name.value.trim(),email=f.email.value.trim().toLowerCase(),r0=f.role.value;
  $('#mErr').textContent='';$('#mOk').textContent='';
  if(!name){$('#mErr').textContent='Indiquez le prénom.';f.name.focus();return}
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){$('#mErr').textContent='Adresse e-mail invalide.';f.email.focus();return}
  const r=await sb.rpc('add_member',{p_email:email,p_name:name,p_role:r0});
  if(r.error){$('#mErr').textContent=errMsg(r.error);return}
  $('#mOk').textContent=`Profil de ${name} enregistré. Envoyez-lui le lien de l’appli : elle se connecte avec ${email}.`;
  f.reset();$('#mfTitle').textContent='Créer un profil';await refreshTeam();team=(await sb.rpc('team_members')).data||team;
}

/* ===== Copie ===== */
async function copyText(text,btn){
  try{await navigator.clipboard.writeText(text);if(btn){const o=btn.textContent;btn.textContent='Copié';setTimeout(()=>btn.textContent=o,1800)}live('Copié')}
  catch(e){dlg(`<h2 id="dlgTitle">Copie impossible</h2><p>Le navigateur refuse la copie. Sélectionnez le texte ci-dessous puis copiez-le.</p><textarea id="cpFallback" style="min-height:220px">${esc(text)}</textarea>`);const t=$('#cpFallback');t.focus();t.select()}
}

/* ===== Évènements ===== */
document.addEventListener('click',async e=>{
  const b=e.target.closest('button,a[data-src]');if(!b)return;
  const d=b.dataset,act=d.act;
  if(d.view){editionTarget=d.edition?+d.edition:null;closeDlg();go(d.view);if(d.view==='notes')$('#nt')?.focus();return}
  if(d.read){e.preventDefault();openReader(d.read);return}
  if(d.reftab){refs.tab=d.reftab;render();return}
  if(d.refedit){openRefEdit(d.refedit==='new'?'new':+d.refedit);return}
  if(d.refdel){if(!b.dataset.armed){b.dataset.armed=1;b.textContent='Confirmer la suppression';return}const r=await sb.rpc('delete_ref',{p_tbl:refs.tab,p_id:+d.refdel});if(r.error){$('#refErr').textContent=errMsg(r.error);return}closeDlg();live('Supprimé');refreshRefs();return}
  if(d.medit){const m=members.find(x=>x.email===d.medit);const f=$('#memberForm');if(!m||!f)return;f.name.value=m.name||'';f.email.value=m.email;f.role.value=m.role;$('#mfTitle').textContent='Modifier le profil de '+(m.name||m.email);f.name.focus();f.scrollIntoView({block:'nearest'});return}
  if(d.mdel){if(!b.dataset.armed){b.dataset.armed=1;b.textContent='Confirmer : retirer l’accès';return}const r=await sb.rpc('remove_member',{p_email:d.mdel});if(r.error)return alertDlg('Impossible',errMsg(r.error));live('Accès retiré');refreshTeam();return}
  if(d.tab){detail=null;tab=d.tab;openId=null;selected.clear();if(view!=='bulletin')view='bulletin';render();return}
  if(d.open){
    if(selecting){document.querySelector('[data-pick="'+d.open+'"]')?.click();return}
    openId=+d.open;mobileList=false;render();focusReader();return;
  }
  if(d.step){const rows=tabList(tab).filter(matches),next=rows[rows.findIndex(i=>i.id===openId)+Number(d.step)];if(next){openId=next.id;render();focusReader()}return}
  if(d.goitem)return openExact(+d.goitem);
  if(d.editfact)return editFact(+d.editfact);
  if(d.mark)return toggleMark(+d.mark,b);
  if(d.zoom)return zoomImage(+d.zoom);
  if(d.review)return reviewProposal(+d.review,d.accept==='yes',b);
  if(d.linkfact)return linkFact(+d.linkfact);
  if(d.unlink){
    const s=items.find(i=>i.id===+d.unlink);
    if(!b.dataset.armed){b.dataset.armed=1;b.textContent='Confirmer le détachement';return}
    if(s)return mutate(s,'unlink_item',{p_source:s.id,p_version:s.version},'Source détachée',b);
  }
  if(d.confirmfact){
    const i=items.find(it=>it.id===+d.confirmfact);
    if(!b.dataset.armed){b.dataset.armed=1;b.textContent='Confirmer sans appliquer la réponse';return}
    if(i)decide(i.id,'ok','Relu et confirmé sans modification');return;
  }
  if(d.dec){if(selecting||pending.size||!b.isConnected)return;if(d.dec==='fix')openCorrection(d.id);else decide(d.id,d.dec);return}
  if(d.undo){const r=await sb.rpc('undo_decision',{p_decision:+d.undo,p_request:uuid()});if(r.error){alertDlg('Annulation impossible',errMsg(r.error));return}await loadAll();render();openJournal();live('Décision annulée');return}
  if(d.copy==='dos'||d.copy==='drf')return copyNewsletter(curNl(),d.copy,b);
  if(d.copy){copyText(document.getElementById(d.copy).textContent,b);return}
  if(d.delnote){if(!b.dataset.armed){b.dataset.armed=1;b.textContent='Confirmer la suppression';return}const r=await sb.from('notes').delete().eq('id',d.delnote);if(r.error)return alertDlg('Suppression impossible',r.error.message);notes=notes.filter(n=>n.id!=d.delnote);render();return}
  if(d.delrule){if(!b.dataset.armed){b.dataset.armed=1;b.textContent='Confirmer la suppression';return}const r=await sb.from('rules').delete().eq('id',d.delrule);if(r.error)return alertDlg('Suppression impossible',r.error.message);rules=rules.filter(x=>x.id!=d.delrule);render();return}
  if(d.nladd){const cur=curNl();const pos=Math.max(-1,...nlItems.filter(x=>x.newsletter_id===cur.id).map(x=>x.position))+1;return nlDo(()=>sb.from('newsletter_items').insert({newsletter_id:cur.id,item_id:+d.nladd,position:pos}))}
  const li=b.closest('[data-nli]');
  if(li){const cur=curNl(),iid=+li.dataset.nli,inCur=nlItems.filter(x=>x.newsletter_id===cur.id).sort((a,b)=>a.position-b.position);
    if('rm' in d)return nlDo(()=>sb.from('newsletter_items').delete().eq('newsletter_id',cur.id).eq('item_id',iid));
    if('star' in d)return nlDo(()=>sb.from('newsletters').update({main_item_id:cur.main_item_id===iid?null:iid}).eq('id',cur.id));
    if(d.mv){const k=inCur.findIndex(x=>x.item_id===iid),j=k+(+d.mv);if(j<0||j>=inCur.length)return;[inCur[k],inCur[j]]=[inCur[j],inCur[k]];
      return nlDo(()=>Promise.all(inCur.map((x,p)=>sb.from('newsletter_items').update({position:p}).eq('newsletter_id',cur.id).eq('item_id',x.item_id))).then(rs=>rs.find(r=>r.error)))}
  }
  switch(act){
    case 'back':backToList();break;
    case 'list':mobileList=!mobileList;selecting=false;selected.clear();render();break;
    case 'close':closeDlg();break;
    case 'copyInvite':{const n=($('#memberForm')||{}).name?.value?.trim();copyText(`Bonjour${n?' '+n:''},\n\nVoici l’appli de veille sur les artistes de la galerie : ${location.href.split('#')[0].split('?')[0]}\nPour vous connecter, saisissez votre adresse e-mail : vous recevrez un lien de connexion (pas de mot de passe).\n`,b);break}
    case 'note':closeDlg();go('notes');setTimeout(()=>$('#nt')&&$('#nt').focus(),50);break;
    case 'journal':openJournal();break;
    case 'help':openHelp();break;
    case 'menu':openMenu();break;
    case 'marks':openMarks();break;
    case 'collect':openCollect();break;
    case 'online':openOnline();break;
    case 'reload':location.reload();break;
    case 'logout':await sb.auth.signOut();location.reload();break;
    case 'undo':doUndo();break;
    case 'dismiss':$('#undoBar').hidden=true;undo=null;break;
    case 'filter':{const f=$('#filters');f.hidden=!f.hidden;b.setAttribute('aria-expanded',!f.hidden);if(!f.hidden)$('#query').focus();break}
    case 'clear':clearTimeout(qT);filt={q:'',artist:'',kind:'',owner:''};for(const x of ['query','fArtist','fKind','fOwner'])$('#'+x).value='';selected.clear();render();break;
    case 'select':selecting=!selecting;selected.clear();$('[data-act=select]').setAttribute('aria-pressed',selecting);render();break;
    case 'selAll':tabList(tab).filter(matches).filter(i=>!flagged(i)).forEach(i=>selected.add(i.id));render();break;
    case 'selNone':selected.clear();render();break;
    case 'batchNo':confirmBatch();break;
    case 'batchGo':runBatch(b);break;
    case 'nlAsk':{const cur=curNl();nlDo(()=>sb.from('newsletters').update({requested_at:new Date().toISOString(),editor_note:$('#nlNote').value||null,want_draft:$('#nlDraft').checked}).eq('id',cur.id));break}
    case 'nlSent':{if(!b.dataset.armed){b.dataset.armed=1;b.textContent='Confirmer : ce numéro a bien été envoyé';return}const cur=curNl();nlDo(()=>sb.from('newsletters').update({status:'envoyée',sent_at:new Date().toISOString()}).eq('id',cur.id));break}
    case 'nlCopy':{const cur=curNl();if(!cur||!b.isConnected)return;
      const r=await sb.rpc('export_selection',{p_newsletter:String(cur.id),p_revision:cur.edition_revision});
      if(!b.isConnected||curNl()?.id!==cur.id||curNl()?.edition_revision!==cur.edition_revision)return;
      if(r.error){$('#nlOut').innerHTML='<p class="err">Copie indisponible : '+esc(r.error.message)+'</p>';return}
      $('#nlOut').innerHTML=(r.data.excluded||[]).length?`<div class="note"><b>Exclues de la copie :</b> ${(r.data.excluded).map(x=>esc((x.title||'#'+x.id)+' ('+x.reason+')')).join(' ; ')}</div>`:'';
      if(r.data.count)copyText(r.data.text,b);else $('#nlOut').innerHTML+='<p class="err">Rien à copier.</p>';break}
  }
});
document.addEventListener('submit',async e=>{
  const f=e.target;
  if(f.id==='filters'){e.preventDefault();return}
  if(f.id==='loginForm'){e.preventDefault();const email=$('#email').value.trim();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){$('#loginMsg').textContent='Saisissez une adresse e-mail valide.';$('#email').focus();return}
    $('#loginMsg').textContent='Envoi du lien…';
    const r=await sb.auth.signInWithOtp({email,options:{emailRedirectTo:location.href.split('#')[0].split('?')[0],shouldCreateUser:true}});
    $('#loginMsg').textContent=r.error?'Erreur : '+r.error.message:'Lien envoyé à '+email+'. Ouvrez votre boîte mail. Rien reçu ? Vérifiez les indésirables, puis renvoyez le lien.';return}
  if(f.id==='noteForm'){e.preventDefault();saveNote();return}
  if(f.id==='refForm'){e.preventDefault();saveRef(f);return}
  if(f.id==='memberForm'){e.preventDefault();saveMember(f);return}
  if(f.id==='ruleForm'){e.preventDefault();const t=$('#rt').value.trim();if(!t)return;const r=await sb.from('rules').insert({text:t}).select().single();if(r.error)return alertDlg('Non enregistrée',r.error.message);rules.push(r.data);render();return}
  if(f.id==='nlNewForm'){e.preventDefault();const from=$('#nlFrom').value,to=$('#nlTo').value;if(!from||!to||to<from)return alertDlg('Période invalide','La fin doit être après le début.');
    return nlDo(()=>sb.from('newsletters').insert({issue_date:$('#nlDate').value,period_start:from,period_end:addDays(to,1)}))}
  if(f.dataset.reply){e.preventDefault();const r=await sb.rpc('reply_request',{p_id:+f.dataset.reply,p_reply:f.reply.value,p_url:f.url.value||null});
    if(r.error){f.querySelector('.err').textContent=errMsg(r.error);return}await reloadRequests();render();live('Réponse envoyée');return}
});
document.addEventListener('change',async e=>{
  const t=e.target;
  if(t.id==='state'){tab=t.value;openId=null;selected.clear();render();return}
  if(t.id==='fArtist'){filt.artist=t.value;openId=null;selected.clear();render();return}
  if(t.id==='fKind'){filt.kind=t.value;openId=null;selected.clear();render();return}
  if(t.id==='fOwner'){filt.owner=t.value;openId=null;selected.clear();render();return}
  if(t.dataset.pick){t.checked?selected.add(+t.dataset.pick):selected.delete(+t.dataset.pick);t.closest('.row').classList.toggle('checked',t.checked);renderBatch(tabList(tab).filter(matches).filter(i=>!flagged(i)));return}
  if('toggle' in t.dataset){const id=t.closest('[data-rule]').dataset.rule;const r=await sb.from('rules').update({active:t.checked}).eq('id',id);if(r.error)return alertDlg('Non enregistré',r.error.message);rules.find(x=>x.id==id).active=t.checked;return}
  const cur=curNl();
  if(cur&&['nlNote','nlDraft'].includes(t.id)){
    const patch=t.id==='nlNote'?{editor_note:t.value||null}:{want_draft:t.checked};
    const r=await sb.from('newsletters').update(patch).eq('id',cur.id);
    if(r.error)return alertDlg('Modification non enregistrée',errMsg(r.error));
    await loadNl();
    if(view==='newsletter'&&curNl()?.id===cur.id&&document.activeElement?.id!=='nlNote')render();
    return;
  }
});
document.addEventListener('input',e=>{
  if(['nlNote','nlDraft'].includes(e.target.id)){
    for(const el of $$('#dos,#drf,[data-copy=dos],[data-copy=drf]'))el.hidden=true;
    const s=$('[data-act=nlAsk]')?.nextElementSibling;if(s)s.textContent='Sélection modifiée · dossier à préparer';
  }
  if(e.target.id==='refQ'){refs.q=e.target.value;renderRefBody()}});
let qT=null;
$('#query').addEventListener('input',e=>{clearTimeout(qT);qT=setTimeout(()=>{filt.q=e.target.value;openId=null;selected.clear();renderBulletin()},200)});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('#undoBar').hidden&&!$('#dialog').open){$('#undoBar').hidden=true;return}
  if(!keys||e.repeat||e.isComposing||selecting||detail||pending.size||view!=='bulletin'||(mobileList&&matchMedia('(max-width: 900px)').matches)||$('#dialog').open||recOn||e.ctrlKey||e.metaKey||e.altKey)return;
  const tg=e.target;if(tg&&(['INPUT','TEXTAREA','SELECT'].includes(tg.tagName)||tg.isContentEditable))return;
  const list=tabList(tab).filter(matches);const k=list.findIndex(i=>i.id===openId);const it=list[k];
  const key=e.key.toLowerCase();
  if(e.target.closest?.('.changeBlock'))return;
  if(['v','c','e'].includes(key)&&(!it||flagged(it)||!canDecide()||!document.getElementById('f-'+it.id)))return;
  if(key==='j'||key==='k'){const n=list[Math.max(0,Math.min(list.length-1,k+(key==='j'?1:-1)))];if(n){openId=n.id;render();const h=document.getElementById('t-'+n.id);if(h)h.focus()}e.preventDefault()}
  else if(key==='s'&&it&&safeUrl(it.url)){window.open(it.url,'_blank','noopener');e.preventDefault()}
  else if(key==='v'&&it&&it.status!=='ok'){decide(it.id,'ok');e.preventDefault()}
  else if(key==='c'&&it&&it.status!=='fix'){openCorrection(it.id);e.preventDefault()}
  else if(key==='e'&&it&&it.status!=='no'){decide(it.id,'no');e.preventDefault()}
  else if(key==='z'&&undo){doUndo();e.preventDefault()}
});
window.addEventListener('beforeunload',e=>{if(pending.size){e.preventDefault();e.returnValue=''}});

/* ===== Démarrage ===== */
(async()=>{
  const {data}=await sb.auth.getSession();
  if(!data.session){$('#login').classList.remove('hidden');return}
  me=(data.session.user.email||'').toLowerCase();
  $('#tools').classList.remove('hidden');$('#app').classList.remove('hidden');
  const ok=await loadAll();if(!ok)return;
  $('#pname').textContent=who(me);$('#pinit').textContent=(who(me)[0]||'?').toUpperCase();
  const hv=new URLSearchParams(location.search).get('v');if(hv&&visibleViews().some(v=>v[0]===hv))view=hv;
  render();
  let t=null;const re=()=>{clearTimeout(t);t=setTimeout(async()=>{if(pending.size)return;if(await loadAll())render()},700)};
  sb.channel('veille').on('postgres_changes',{event:'*',schema:'public',table:'item_changes'},re).on('postgres_changes',{event:'*',schema:'public',table:'newsletter_items'},re).on('postgres_changes',{event:'*',schema:'public',table:'items'},re).on('postgres_changes',{event:'*',schema:'public',table:'notes'},re)
    .on('postgres_changes',{event:'*',schema:'public',table:'newsletters'},re).on('postgres_changes',{event:'*',schema:'public',table:'requests'},re).on('postgres_changes',{event:'*',schema:'public',table:'artists'},re).on('postgres_changes',{event:'*',schema:'public',table:'sources'},re).subscribe();
})();
}
