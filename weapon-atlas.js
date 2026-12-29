import {verifiedGzipJSON} from './verified-gzip.js?v=1';
import {assetURL} from './asset-url.js?v=0343-1';
const $=s=>document.querySelector(s),el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const envSelect=$('#atlas-environment'),query=$('#atlas-query'),form=$('#atlas-form'),kind=$('#atlas-kind'),list=$('#atlas-weapon-list'),detail=$('#atlas-detail'),status=$('#atlas-load-status');
const ENV_FILES=Object.freeze({"prod-0326":"weapon-atlas.json","canary-0326":"weapon-atlas.json","canary-0327":"weapon-atlas-0327.json","canary-0328":"weapon-atlas-0328.json","canary-0329":"https://zuriel-labs.github.io/halo-survivor-guide-media/manifests/0.3.43/weapon-atlas-0329.json.gz"});
const requested=new URL(location.href).searchParams.get("env");
let atlas,active=null,activeTarget=null,env=Object.hasOwn(ENV_FILES,requested)?requested:"prod-0326",lastVideo=null,loadSerial=0;
envSelect.value=env;
const referencePattern=/^(WPN\d{3})(?:-([SPEM]))?$/i;
const parseRef=v=>{const m=String(v||'').trim().match(referencePattern);return m?{id:m[1].toUpperCase(),part:m[2]?.toUpperCase()||null}:null};
const normalizedPart=(r,part)=>r?.referenceAliases?.[part]||part;
const validPart=(r,part)=>!part||['S','M'].includes(part)||!!r?.referenceAliases?.[part]||(part==='P'&&!!r.projectile)||(part==='E'&&!r.projectile);
const titleCase=s=>s.split(/[-_ ]+/).map(w=>w? w[0].toUpperCase()+w.slice(1):'').join(' ');
const displayKind=r=>r.behaviorKind|| (r.form==='overcharge'?(r.projectile?'Signature Projectile':'Signature Effect'):titleCase(r.kind));
const variant=r=>({base:'Base',refit:'Refit',overcharge:'Overcharge',equipment:'Equipment Effect'}[r.form]||r.form);
function updateURL(){const u=new URL(location.href);u.searchParams.set('env',env);u.hash=active?.id?(active.id+(activeTarget?'-'+activeTarget:'')):'';history.replaceState(null,'',u)}
function stopVideo(){if(lastVideo){lastVideo.pause();lastVideo.removeAttribute('src');lastVideo.load();lastVideo=null}}
function matches(r){const q=query.value.trim().toLowerCase(),ref=parseRef(q);if(ref&&(r.id!==ref.id||!validPart(r,ref.part)))return false;return(!q||ref||[r.name,r.id,r.kind,displayKind(r),variant(r)].some(x=>String(x).toLowerCase().includes(q)))&&(form.value==='all'||r.form===form.value)&&(kind.value==='all'||displayKind(r)===kind.value)}
function markTarget(){const q=parseRef(query.value),part=q&&q.id===active?.id?q.part:activeTarget;activeTarget=active&&validPart(active,part)?normalizedPart(active,part):null;for(const x of detail.querySelectorAll('[data-reference]'))x.classList.toggle('reference-target',x.dataset.reference===active?.id+'-'+activeTarget);updateURL()}
function drawList(selectFirst=true){
 const rows=atlas.entries.filter(matches);list.replaceChildren();$('#atlas-result-count').textContent=rows.length+' of '+atlas.entries.length+' Weapons And Effects';
 for(const r of rows){const b=el('button','weapon-row');b.type='button';b.setAttribute('aria-pressed',String(active?.id===r.id));b.dataset.weapon=r.id;const img=el('img');img.src=assetURL(r.weapon.asset);img.alt='';img.loading='lazy';img.width=40;img.height=40;const t=el('span');t.append(el('strong','',r.name),el('small','',r.id+' · '+variant(r)+' · '+displayKind(r)));b.append(img,t);b.onclick=()=>{select(r);for(const c of list.querySelectorAll('button'))c.setAttribute('aria-pressed',String(c.dataset.weapon===r.id));if(matchMedia('(max-width:670px)').matches)detail.scrollIntoView({block:'start',behavior:'auto'})};list.append(b)}
 if(selectFirst&&(!active||!rows.some(r=>r.id===active.id)))select(rows[0]||null);else{if(selectFirst)activeTarget=parseRef(query.value)?.part||null;markTarget();}
 for(const c of list.querySelectorAll('button'))c.setAttribute('aria-pressed',String(c.dataset.weapon===active?.id));
}
function staticCard(title,src,copy,cls=''){const box=el('article','atlas-visual-card');box.append(el('h3','',title));const mat=el('div','sprite-mat '+cls);if(src){const im=el('img');im.src=assetURL(src);im.alt=title;mat.append(im)}else mat.append(el('span','',copy));box.append(mat);if(src&&copy)box.append(el('p','',copy));return box}
function referenceText(r){return ['Halo Survivor · '+atlas.version+' · '+atlas.environments[env].label+' · Guide '+atlas.guideVersion, r.id+' — '+r.name, 'Form: '+variant(r)+' · '+displayKind(r),...(activeTarget?['Selected Reference: '+r.id+'-'+activeTarget]:[]),'Source: '+atlas.sourceCommit,...(r.captureSourceCommit?['Native Recording Source: '+r.captureSourceCommit,'Native Recording Provenance: '+r.captureVerification]:[]),'Weapon Sprite: '+r.id+'-S','Attack Motion: '+r.id+'-M',r.projectile?'Projectile: '+r.id+'-P':'Rendered Effect: '+r.id+'-E',...(r.referenceAliases?.P?['Historical Reference: '+r.id+'-P resolves to '+r.id+'-E in this release']:[])].join('\n')}
function sourceComparison(r){
 if(!r.referenceComparison)return null;
 const c=r.referenceComparison,box=el("details","atlas-provenance atlas-comparison");box.append(el("summary","","Halo Source Comparison"));
 const d=el("dl");const field=(k,v)=>{if(v!=null&&v!=="")d.append(el("dt","",k),el("dd","",String(v)))};
 field("Reference Identity",c.identity);field("Reference Edition And Mode",c.edition);field("Reference Appearance",c.visual);field("Reference And Survivor Role",c.role);field("Owner-Approved Adaptation",c.adaptation);field("Numeric Evidence Boundary",c.boundary||c.numericStatus);
 if(c.variance?.length){
  const v=c.variance.map(x=>(x.key.endsWith("-max")?"Max / Refit":"Level 1")+": "+x.baselineDamage.toFixed(2)+" → "+x.candidateDamage.toFixed(2)+(x.baselineDamage===0&&x.candidateDamage===0?" (both zero; role-specific trigger evidence)":x.deltaPct===null?" (not comparable)":(" ("+(x.deltaPct>0?"+":"")+x.deltaPct.toFixed(2)+"%)"))).join("\n");
  field("10-Second Native Survivor Fixture",v);
 }
 if(c.manualTrigger?.length){field("Native Manual Trigger Comparison",c.manualTrigger.map(x=>x.key+": "+x.baselineManualCasts+" → "+x.candidateManualCasts+" casts; "+x.baselineDamage.toFixed(2)+" → "+x.candidateDamage.toFixed(2)+" damage").join("\n"));}
 if(c.actualTrigger){field("Native Conditional Trigger",c.actualTrigger.damage.toFixed(2)+" synthetic damage; actual trigger confirmed");}
 if(c.actualParams?.length){const values=c.actualParams;field("Current Native Parameters",values.map(x=>x.label+": "+x.display).join("\n"));}
 box.append(d);if(c.sources?.length){const links=el("div","comparison-sources");for(const [i,url] of c.sources.entries()){try{const u=new URL(url);if(u.protocol!=="https:")continue;const a=el("a","","Reference Source "+(i+1));a.href=u.href;a.target="_blank";a.rel="noopener noreferrer";links.append(a)}catch{}}if(links.children.length)box.append(links);}
 return box;
}
function select(r){
 stopVideo();const previous=active;active=r;const q=parseRef(query.value);activeTarget=r&&q&&q.id===r.id&&validPart(r,q.part)?normalizedPart(r,q.part):(previous?.id===r?.id?activeTarget:null);detail.replaceChildren();if(!r){detail.append(el('p','', 'No Matching Weapons'));updateURL();return;}
 updateURL();const head=el('div','atlas-detail-head'),t=el('div','atlas-title');t.append(el('div','atlas-kind',variant(r).toUpperCase()+' · '+displayKind(r).toUpperCase()),el('h2','',r.name));if(r.description)t.append(el('p','atlas-description',r.description));
 const copy=el('button','ref-copy','Copy '+r.id);copy.type='button';copy.setAttribute('aria-label','Copy Weapon Reference '+r.id);const feedback=el('div','','');feedback.id='atlas-copy-status';feedback.role='status';copy.onclick=async()=>{try{await navigator.clipboard.writeText(referenceText(r));feedback.textContent='Reference Copied'}catch{feedback.textContent=referenceText(r)}};head.append(t,copy);detail.append(head);
 const columns=el('div','atlas-panels'),staticColumn=el('div','atlas-static');
 const weaponCard=staticCard('Weapon Sprite',r.weapon.asset,r.weapon.shared?'Shared Native Sprite · '+r.id+'-S':'Native Selection Sprite · '+r.id+'-S');weaponCard.dataset.reference=r.id+'-S';staticColumn.append(weaponCard);
 if(r.projectile){const projectileCard=staticCard('Observed Projectile',r.projectile.asset,'Native Render At Captured Orientation · '+r.id+'-P','projectile');projectileCard.dataset.reference=r.id+'-P';staticColumn.append(projectileCard);}
 else{const box=staticCard('Rendered Effect',r.still.asset,'Native Effect Still · '+r.id+'-E','effect');box.dataset.reference=r.id+'-E';staticColumn.append(box)}
 columns.append(staticColumn);
 const motion=el('article','atlas-motion');motion.dataset.reference=r.id+'-M';motion.append(el('h3','', 'Native Attack Motion · '+r.id+'-M'));
 if(r.motion){const v=el('video');v.loop=true;v.muted=true;v.playsInline=true;v.preload='none';v.poster=assetURL(r.still.asset);v.src=assetURL(r.motion.asset);v.setAttribute('aria-label',r.name+' Native Attack Animation');v.width=r.motion.width;v.height=r.motion.height;lastVideo=v;motion.append(v);
 const controls=el('div','motion-controls'),play=el('button','motion-play','Play Motion');play.type='button';play.setAttribute('aria-label','Play Motion');
 const seekWrap=el('div','motion-seek'),seek=el('input');seek.type='range';seek.min='0';seek.max=r.motion.duration;seek.step='.05';seek.value='0';seek.disabled=true;seek.setAttribute('aria-label','Motion Position');
 const time=el('span','motion-time','0.0 / '+r.motion.duration.toFixed(1)+' s');seekWrap.append(seek,time);controls.append(play,seekWrap);motion.append(controls);
 const updatePlay=()=>{play.textContent=v.paused?'Play Motion':'Pause Motion';play.setAttribute('aria-label',play.textContent)};
 play.onclick=async()=>{if(!v.paused){v.pause();return}try{await v.play()}catch(e){feedback.textContent='Motion Playback Unavailable';console.error(e)}};
 v.addEventListener('play',updatePlay);v.addEventListener('pause',updatePlay);v.addEventListener('loadedmetadata',()=>{seek.disabled=false;seek.max=v.duration;time.textContent='0.0 / '+v.duration.toFixed(1)+' s'});
 v.addEventListener('timeupdate',()=>{seek.value=String(v.currentTime);time.textContent=v.currentTime.toFixed(1)+' / '+(Number.isFinite(v.duration)?v.duration:r.motion.duration).toFixed(1)+' s'});seek.addEventListener('input',()=>{v.currentTime=Number(seek.value)});v.addEventListener('error',()=>{if(v.isConnected)feedback.textContent='Motion Playback Unavailable'});const m=el('div','motion-meta');m.append(el('p','',r.motion.duration.toFixed(1)+' Seconds · '+r.motion.fps+' fps · Native Speed'),el('p','',r.projectile?'Actual Projectile / Effect':'Actual Rendered Effect · '+r.id+'-E'));motion.append(m);if(r.note)motion.append(el('div','atlas-uncertainty',r.note))}
 else{const im=el('img');im.src=assetURL(r.still?.asset||r.weapon.asset);im.alt=r.name+' verified still';motion.append(im);motion.append(el('div','atlas-uncertainty',r.note||'Motion Evidence Not Available'))}
 columns.append(motion);detail.append(columns,feedback);const comparison=sourceComparison(r);if(comparison)detail.append(comparison);
 const provenance=el('details','atlas-provenance');provenance.append(el('summary','','Capture And Source Provenance'));const dl=el('dl');const row=(k,v)=>{dl.append(el('dt','',k),el('dd','',v))};
 row('Environment',atlas.environments[env].label+' · '+atlas.version);row('Source Commit',atlas.sourceCommit);if(r.captureSourceCommit){row('Native Recording Source',r.captureSourceCommit);row('Native Recording Provenance',r.captureVerification)}else if(atlas.captureSourceCommit&&atlas.captureSourceCommit!==atlas.sourceCommit)row('Native Capture Source',atlas.captureSourceCommit);row('Immutable Build',atlas.buildDigest);row('Source Weapon',r.sourceKey);row('Selection Art',r.weapon.source);row('Availability',r.availability);row('Source Move Kind',titleCase(r.kind));row('Capture Path',r.captureMethod);if(r.signature)row('Overcharge Binding',r.signature.resolved+' · '+(r.signature.contract?'Native Gameplay Contract':'Native Signature Visual'));if(r.motion)row('Motion SHA256',r.motion.sha256);if(r.projectile)row('Projectile Shape',r.projectile.shape);if(r.observedProjectiles?.length>1)row('Observed Projectile Shapes',r.observedProjectiles.join(', '));if(!r.projectile)row('Effect Evidence','Native rendered still and motion; no standalone projectile sample was extracted.');if(r.referenceAliases?.P)row('Historical Reference',r.id+'-P → '+r.id+'-E in this release');row('Capture Context','Isolated Synthetic Gameplay · No Real Player Save');provenance.append(dl);const link=el('a','','View Exact Game Source');link.href='https://github.com/Zuriel-Labs/halo-survivor/tree/'+atlas.sourceCommit;link.target='_blank';link.rel='noopener noreferrer';if(atlas.buildDigest?.startsWith('sha256:'))provenance.append(link);detail.append(provenance);markTarget();
}
envSelect.onchange=()=>loadEnvironment(envSelect.value,active?.id,activeTarget);query.addEventListener("input",()=>drawList());form.onchange=kind.onchange=()=>drawList();
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",e=>{if(e.matches)lastVideo?.pause()});window.addEventListener("pagehide",stopVideo);document.addEventListener("visibilitychange",()=>{if(document.hidden)lastVideo?.pause()});
async function loadEnvironment(next,preferred,part){
 const serial=++loadSerial;stopVideo();atlas=null;active=null;activeTarget=null;list.replaceChildren();detail.replaceChildren();$("#atlas-result-count").textContent="";$("#atlas-version").textContent="Verifying…";$("#atlas-summary").textContent="Loading Verified Weapon Inventory…";query.disabled=form.disabled=kind.disabled=true;status.textContent="Loading Verified Weapon Inventory…";
 try{
  const data=next==="canary-0329"?await verifiedGzipJSON(ENV_FILES[next]+"?v=adff9b1188c9","adff9b1188c90f54d297eedc5585b641957f153073d93b6d36b080bddc7045e2",1008069):await fetch(ENV_FILES[next]+"?v=halo-0328-1").then(r=>{if(!r.ok)throw Error("Inventory Unavailable");return r.json()});if(serial!==loadSerial)return;
  if(!data.inventoryComplete||!data.environments[next]||data.entries.length!==262)throw Error("Inventory Not Verified");
  atlas=data;env=next;envSelect.value=env;
  $("#atlas-version").textContent=data.version;
  $("#atlas-summary").textContent=atlas.counts.base+" Base · "+atlas.counts.refit+" Refits · "+atlas.counts.overcharge+" Overcharge"+(atlas.counts.equipment?" · "+atlas.counts.equipment+" Equipment Effects":"");
  const priorKind=kind.value;kind.replaceChildren();const all=el("option","","All Attacks");all.value="all";kind.append(all);
  for(const n of [...new Set(atlas.entries.map(displayKind))].sort()){const opt=el("option","",n);opt.value=n;kind.append(opt)}
  kind.value=[...kind.options].some(o=>o.value===priorKind)?priorKind:"all";
  active=atlas.entries.find(x=>x.id===preferred)||atlas.entries[0];activeTarget=validPart(active,part)?normalizedPart(active,part):null;
  const q=parseRef(query.value);if(q&&q.id===active.id&&!validPart(active,q.part))query.value=active.id;
  drawList(false);select(active);const focus=list.querySelector('[data-weapon="'+active.id+'"]');if(focus)focus.scrollIntoView({block:"nearest"});status.textContent="";query.disabled=form.disabled=kind.disabled=false;
 }catch(e){if(serial!==loadSerial)return;status.textContent="Could Not Load Verified Weapon Atlas";$("#atlas-version").textContent="Unverified";$("#atlas-summary").textContent="No Inventory Displayed";console.error(e);}
}
const linked=parseRef(decodeURIComponent(location.hash.slice(1)));
loadEnvironment(env,linked?.id,linked?.part);
// In-page exact reference links are real navigation too. replaceState does not
// fire hashchange, so local selection updates cannot recurse into this handler.
window.addEventListener('hashchange',()=>{
 if(!atlas)return;
 const r=parseRef(decodeURIComponent(location.hash.slice(1)));
 if(!r)return;
 const row=atlas.entries.find(x=>x.id===r.id);
 if(!row||!validPart(row,r.part))return;
 query.value=r.id+(r.part?'-'+r.part:'');form.value='all';kind.value='all';
 activeTarget=r.part;drawList();if(active?.id!==row.id)select(row);
 const target=detail.querySelector('.reference-target');if(target)target.scrollIntoView({block:'nearest'});
});
