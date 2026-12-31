import {assetURL} from './asset-url.js?v=4b459363bf64';
const $=id=>document.getElementById(id);
import {adaptCatalog,pickReference} from './catalog-resolver.js?v=e177bbb654cf';
import {verifiedGzipJSON} from './verified-gzip.js?v=e48a1552ac5a';
let catalog,index,hierarchy;
async function verifiedJSON(path,sha){const r=await fetch(path);if(!r.ok)throw Error("Guide Metadata Unavailable");const bytes=await r.arrayBuffer(),actual=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");if(actual!==sha)throw Error("Guide Metadata Integrity Failure");return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes))}
try{
 [catalog,index,hierarchy]=await Promise.all([
 verifiedJSON("reference-catalog.json?v=6ab37acb34c2","6ab37acb34c208e90c2e651b96c1e5abd9aa620e9a3717d6034d389d859401f8"),
 verifiedGzipJSON('https://zuriel-labs.github.io/halo-survivor-guide-media/manifests/0.3.54/guide-0354.json.gz?v=ff73bd8af487','ff73bd8af487c0cd61cfb566fc349408003fa363b9e28f4d9d7e6d9e314dc8be',68751240),
 verifiedJSON('guide-hierarchy.json?v=1c3e9c51f684','1c3e9c51f684d5ac205c9e7ef37340017f47099c0855b8cdc77e8771a95f681e')
 ]);
 if(index.guideVersion!==hierarchy.guideVersion||hierarchy.guideVersion!=='0.3.54'||hierarchy.captureManifestSHA256!=='ff73bd8af487c0cd61cfb566fc349408003fa363b9e28f4d9d7e6d9e314dc8be'||JSON.stringify(index.currentSets)!==JSON.stringify(Object.keys(hierarchy.currentSources))||index.currentSets.some(id=>index.sets.find(s=>s.id===id)?.sourceCommit!==hierarchy.currentSources[id]))throw Error('Unexpected Current Release');
 const screenIds=Object.keys(catalog.screens);if(Object.keys(hierarchy.screens).length!==screenIds.length||screenIds.some(id=>!hierarchy.screens[id]||hierarchy.screens[id].chapter!==catalog.screens[id].chapter)||Object.entries(hierarchy.referenceRoutes).some(([id,target])=>!catalog.references[id]||!catalog.screens[target]))throw Error('Navigation Catalog Mismatch');
 index={...index,guideVersion:hierarchy.guideVersion};
}catch(e){document.getElementById('guideBadge').textContent='Guide Unverified';const main=document.querySelector('main');main.replaceChildren();const warning=document.createElement('p');warning.role='alert';warning.textContent='Could Not Verify Current Guide. Retry this page; no earlier release is displayed as current.';main.append(warning);document.querySelectorAll('#build,#legacy,#weapon-atlas-link').forEach(n=>{n.hidden=true;n.disabled=true});throw e}

const data=adaptCatalog(catalog,index);
document.getElementById('guideBadge').textContent='Guide '+index.guideVersion;
const buildSelect=$('build'),legacySelect=$('legacy'),nav=$('navigation'),search=$('search'),chapter=$('chapter');
const requested=new URLSearchParams(location.search).get('source');let build=data.sets.find(s=>s.id===(data.currentSets.includes(requested)?requested:data.defaultSet))||data.sets[0],section=build.sections?.[0]||data.sections[0].id,screenFilter='',viewMode=index.defaultView||'Full',orientationByMode={Tablet:'landscape',Mobile:'landscape'},hover=null,showLabels=true,leaderFrame=0;
const sectionsById=new Map(data.sections.map(s=>[s.id,s]));
const cards=new Map(),captureSelection=new Map();
const observer=new ResizeObserver(()=>requestLeaders());
const currentIds=new Set(data.currentSets||[data.defaultSet]);
function addOption(select,id,label){const o=document.createElement('option');o.value=id;o.textContent=label;select.append(o)}
for(const select of [buildSelect,legacySelect]){const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='';placeholder.disabled=true;placeholder.hidden=true;placeholder.setAttribute('aria-hidden','true');select.append(placeholder)}
function semver(s){return (s.label.match(/\d+\.\d+\.\d+/)?.[0]||'0.0.0').split('.').map(Number)}
const legacySets=data.sets.filter(s=>!currentIds.has(s.id)).sort((a,b)=>{const x=semver(a),y=semver(b);for(let i=0;i<3;i++)if(x[i]!==y[i])return y[i]-x[i];const prod=s=>/production/i.test(s.label)&&!/canary/i.test(s.label)?0:1;return prod(a)-prod(b)});
for(const s of data.sets.filter(s=>currentIds.has(s.id)))addOption(buildSelect,s.id,s.label)
for(const s of legacySets)addOption(legacySelect,s.id,s.label)
function syncSelectors(){buildSelect.value=currentIds.has(build.id)?build.id:'';legacySelect.value=currentIds.has(build.id)?'':build.id;const atlasLink=document.getElementById('weapon-atlas-link');if(atlasLink)atlasLink.href='weapon-atlas.html?env='+(['canary-0329','canary-0333','canary-0334','prod-0333','prod-0334','canary-0334-guide0350','prod-0334-guide0350','canary-0335','prod-0335','canary-0336','prod-0336'].includes(build.id)?'canary-0329':build.id==='canary-0328'?'canary-0328':build.id==='canary-0327'?'canary-0327':build.environment==='Canary'?'canary-0326':'prod-0326')}
syncSelectors();
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function button(label,action,cls=''){const b=node('button',cls,label);b.type='button';b.onclick=action;return b}
function navigationFor(id){return hierarchy.screens[id]}
function navigationPath(id){const h=navigationFor(id);return h?[h.panel,h.view].join(' › '):''}
function panelFor(id){return navigationFor(id)?.panel||''}
function navLabel(g,peers){const h=navigationFor(g.id);if(!h)return g.name;const duplicate=peers.some(q=>q.id!==g.id&&navigationFor(q.id)?.view===h.view),sameVariant=peers.some(q=>q.id!==g.id&&navigationFor(q.id)?.variant===h.variant);return h.view+(duplicate?' · '+(h.variant||g.id)+(h.variant&&sameVariant?' · '+g.id:''):'')}
function profileTarget(id){if(!currentIds.has(build.id)||viewMode==='Full')return id;const target=profilesFor(viewMode)?.[id]?id:build.profilePairs?.[id];return target&&profilesFor(viewMode)?.[target]?target:null}
function visibleSections(){return (build.sections||data.sections.map(s=>s.id)).map(id=>sectionsById.get(id)).filter(Boolean)}
function orientationChoices(mode){return ['landscape','portrait'].filter(o=>Object.keys(build.profileOrientationViews?.[mode]?.[o]||{}).length)}
function activeOrientation(mode){const choices=orientationChoices(mode);return choices.includes(orientationByMode[mode])?orientationByMode[mode]:(choices[0]||'')}
function profilesFor(mode){const o=activeOrientation(mode);return o?build.profileOrientationViews[mode][o]:build.profileViews?.[mode]}
function captureKey(id){return build.id+'|'+viewMode+'|'+activeOrientation(viewMode)+'|'+id}
function captureOptions(id){if(currentIds.has(build.id)){if(viewMode==="Full")return build.fullViews?.[id]||[build.menuImages?.[id]].filter(Boolean);const profile=profilesFor(viewMode)?.[id];return profile?.pages||[profile].filter(Boolean)}return build.fullViews?.[id]||build.captureViews?.[id]||[build.menuImages?.[id]].filter(Boolean)}
function acceptedGroup(g){return !currentIds.has(build.id)||(viewMode==="Full"?(!/mobile/i.test(g.screen.variant)||screenFilter===g.id||build.fullStandaloneScreens?.includes(g.id)||build.fullSupplementScreens?.includes(g.id)):Boolean(profilesFor(viewMode)?.[g.id]))}
function allCurrentViews(id){return [...(build.fullViews?.[id]||[]),...(build.captureViews?.[id]||[]),...Object.values(build.profileViews||{}).flatMap(p=>p[id]?.pages||[p[id]].filter(Boolean)),...Object.values(build.profileOrientationViews||{}).flatMap(m=>Object.values(m).flatMap(p=>p[id]?.pages||[p[id]].filter(Boolean)))]}
function fullCounterpart(id){return Object.entries(build.profilePairs||{}).find(([,touch])=>touch===id)?.[0]||id}
function viewName(g){if(!currentIds.has(build.id)||viewMode==="Full")return build.screenNameOverrides?.[g.id]||g.name;return (build.screenNameOverrides?.[g.id]||g.screen.name)+" · "+(activeAsset(g.id)?.captureLabel||viewMode)}
const allTermCache=new Map();function allTermsFor(g){const key=captureKey(g.id);if(allTermCache.has(key))return allTermCache.get(key);const entries=new Map(),bases=new Map(g.terms.map(q=>[q.id,q]));for(const v of [...allCurrentViews(g.id),...captureOptions(g.id)])for(const [id,t] of Object.entries(v.termOverrides||{}))if(t.verified===true&&t.bounds){const base=bases.get(id);if(base)entries.set(id,{...base,...t})}const aliases=build.referenceAliasOverrides||{};for(const [old,id] of Object.entries(aliases))if(entries.has(id)){const t=entries.get(id);t.aliases=[...(t.aliases||[]),old,...(catalog.references[old]?.aliases||[])]}const result=[...entries.values()];allTermCache.set(key,result);return result}

function activeAsset(id){const views=captureOptions(id);return views.find(v=>v.captureId===captureSelection.get(captureKey(id)))||views[0]}
function sourceLabel(screenId,asset){
 const views=captureOptions(screenId),at=views.findIndex(v=>v.captureId===asset.captureId),short=asset.captureLabel||'';
 if(viewMode==='Full'&&views.length>1)return 'Full Page '+(at+1)+'/'+views.length+(short&&!/^Page \d+$/.test(short)?' · '+short:'');
 if(viewMode!=='Full'&&views.length>1)return (short||viewMode)+' · Page '+(at+1)+'/'+views.length;
 return viewMode==='Full'&&short&&short!=='Full'?'Full · '+short:short||viewMode;
}

function groupTerms(g){const settings=activeAsset(g.id)||{},all=captureOptions(g.id),primary=all[0]||settings;const terms=g.terms.filter(t=>!settings.hideTerms?.includes(t.id)).map(t=>({...t,...settings.termOverrides?.[t.id]}));const preferred=currentIds.has(build.id)?(settings.order||primary.order):(viewMode==='Full'&&!/^Tablet (Portrait|Native Target Choices)/.test(settings.captureLabel||'')?(primary.order||settings.order):(settings.order||primary.order));if(preferred){const order=new Map(preferred.map((id,i)=>[id,i]));terms.sort((a,b)=>(order.get(a.id)??1e9)-(order.get(b.id)??1e9))}return currentIds.has(build.id)?terms.filter(t=>t.verified===true&&t.bounds):terms}
function targetAvailable(id,screenId){return id===screenId||(currentIds.has(build.id)?allCurrentViews(screenId):captureOptions(screenId)).some(v=>v.termOverrides?.[id]?.verified===true&&v.termOverrides[id].bounds)}
function preferredMeasuredPage(views,id,whole=false){if(whole)return views[0];const measured=views.filter(v=>v.termOverrides?.[id]?.verified===true&&v.termOverrides[id].bounds);return measured.find(v=>!v.termOverrides[id].partial&&v.termOverrides[id].hitTarget!==false)||measured.find(v=>!v.termOverrides[id].partial)||measured.find(v=>v.termOverrides[id].hitTarget!==false)||measured[0]}
function previewReference(id,s,screenId){const current=activeAsset(screenId);if(id===screenId||current?.termOverrides?.[id]?.verified===true)return false;const alternate=currentIds.has(build.id)?preferredMeasuredPage(captureOptions(screenId),id):captureOptions(screenId).find(v=>v.termOverrides?.[id]?.verified===true&&v.termOverrides[id].bounds);if(!alternate)return false;captureSelection.set(captureKey(screenId),alternate.captureId);refreshCaptureCard(s,screenId,id);return true}

export function wholeScreenId(setId,screenId){
 return screenId;
}
function wholeReference(screenId){const old=catalog.screens[screenId]?.legacyKey;return {id:wholeScreenId(build.id,screenId),title:'Whole Screen',desc:'',bounds:[0,0,100,100],verified:true,whole:true,aliases:old?[old,build.id+'/'+old+'-00','screen:'+old]:[]}}
function termsFor(s){
 if(!visibleSections().includes(s))return [];
 const base=build.images?.[s.id]?[wholeReference(s.id),...(s.terms||[])]:[];
 const searchTerms=g=>{const measured=allTermsFor(g),seen=new Set(measured.map(t=>t.id));return [...measured,...g.terms.filter(t=>!seen.has(t.id)&&!build.referenceAliasOverrides?.[t.id]).map(t=>({...t,verified:false,unavailableReason:build.unavailableReasons?.[t.id]||'No fully visible measured target in this viewport; see Full or another actual screen state.'}))]};
 return [...base.map(t=>({...t,section:s.name,sectionId:s.id,group:s.id})),...(s.groups||[]).filter(g=>build.menuImages?.[g.id]).flatMap(g=>[wholeReference(g.id),...(currentIds.has(build.id)?searchTerms(g):groupTerms(g))].map(t=>({...t,screen:build.screenNameOverrides?.[g.id]||g.name,path:navigationPath(g.id),section:s.name,sectionId:s.id,group:g.id})))]
}
// Each environment/screen has its own transient selection and durable-in-session draft.
const states=new Map();
export function scopeKey(setId,sectionId,screenId){return JSON.stringify([setId,sectionId,screenId])}
function stateFor(s,screenId){
 const key=scopeKey(build.id,s.id,screenId);
 if(!states.has(key))states.set(key,{selected:new Set(),selectionEvidence:new Map(),added:[],happened:'',expected:''});
 return states.get(key);
}
export function toggleReference(state,id){
 if(state.selected.has(id))state.selected.delete(id);else state.selected.add(id)
}
export function addReferences(state,terms){
 state.added=Array.from(state.selected,id=>terms.get(id)).filter(Boolean).map(t=>({id:t.id,title:state.selectionEvidence?.get(t.id)?.title||t.title,source:state.selectionEvidence?.get(t.id)||null}));
}
function feedbackContext(c){
 const refs=c.state.added.map(t=>t.id+' — '+t.title+(t.source?' ['+t.source.label+' · '+t.source.id+']':''));
 return ['Halo Survivor · '+build.version+' · '+build.environment+' · Guide '+index.guideVersion,c.baseScreen||c.screen,'Panel / View: '+navigationPath(c.screenId),'Screen ID: '+c.screenId,refs.length?'References: '+refs.join('; '):'References: none added'].join('\n')
}
function syncDraft(c){c.state.happened=c.happened.value;c.state.expected=c.expected.value}
function feedbackText(c){syncDraft(c);return [feedbackContext(c),'What Happened: '+c.state.happened,'Expected Behavior: '+c.state.expected].join('\n')}
function bindDraftField(c,key){const field=c[key];field.addEventListener('input',()=>{c.state[key]=field.value;renderFeedback(c)})}
function ensureDraftField(c,key,ready){const field=c[key];if(ready&&field.disabled){const replacement=document.createElement('textarea');for(const a of field.attributes)if(a.name!=='disabled')replacement.setAttribute(a.name,a.value);replacement.value=c.state[key];field.replaceWith(replacement);c[key]=replacement;bindDraftField(c,key)}else field.disabled=!ready}
function renderFeedback(c){
 c.output.textContent=feedbackContext(c);
 const ready=c.state.added.length>0;
 c.copy.disabled=!ready;ensureDraftField(c,'happened',ready);ensureDraftField(c,'expected',ready);
 if(!c.fallback.hidden)c.fallback.textContent=feedbackText(c);
}
function updateCard(c){
 for(const r of c.legend.querySelectorAll('.term')){const chosen=c.state.selected.has(r.dataset.term);r.classList.toggle('selected',chosen);r.setAttribute('aria-pressed',String(chosen))}
 c.add.disabled=!c.state.selected.size;
 requestLeaders();
}
function toggleTerm(t,s,screenId){
 const state=stateFor(s,screenId),asset=activeAsset(screenId);toggleReference(state,t.id);if(state.selected.has(t.id)){if(asset)state.selectionEvidence.set(t.id,{id:asset.captureId,label:sourceLabel(screenId,asset),title:t.title})}else state.selectionEvidence.delete(t.id);for(const c of cards.values())if(c.state===state)updateCard(c);
}
function chooseReference(t,s,screenId){
 if(currentIds.has(build.id)&&!t.whole&&!targetAvailable(t.id,screenId))return;
 if(search.value.trim()&&t.sectionId){section=t.sectionId;screenFilter=t.group;search.value="";const target=sectionsById.get(section);if(currentIds.has(build.id)){const profile=profilesFor(viewMode)?.[t.group],profilePages=profile?.pages||[profile].filter(Boolean),match=preferredMeasuredPage(profilePages,t.id,t.whole);if(viewMode==="Full"||!match){viewMode="Full";const alternate=preferredMeasuredPage(build.fullViews?.[t.group]||[],t.id,t.whole);if(alternate)captureSelection.set(captureKey(t.group),alternate.captureId)}else captureSelection.set(captureKey(t.group),match.captureId)}toggleTerm({...t,...activeAsset(t.group)?.termOverrides?.[t.id]},target,t.group);layout();return}
 previewReference(t.id,s,screenId);toggleTerm(t,s,screenId);
}

function chooseScreen(id,exact=true){const target=exact?id:(profileTarget(id)||id);screenFilter=target;search.value='';layout()}
function navigateRelated(id){const target=profileTarget(id)||id;if(!captureOptions(target).length)viewMode='Full';const entry=catalog.screens[target];if(!entry||!build.menuImages?.[target])return;section=entry.chapter;chooseScreen(target)}
function relatedView(t,screenId){if(!currentIds.has(build.id)||!t.verified||!t.bounds)return null;const target=hierarchy.referenceRoutes[t.id];if(!target||!build.menuImages?.[target]||target===screenId||navigationPath(target)===navigationPath(screenId))return null;const b=button('View '+navigationPath(target),()=>navigateRelated(target),'related-view');b.setAttribute('aria-label','Open related Guide view: '+navigationPath(target));b.dataset.relatedScreen=target;return b}

function visualFrame(asset,zoom=false){
 const frame=node('div',asset.cropBox?'screen-crop':asset.crop||'image-frame');frame.dataset.referenceFrame='';
 const img=node('img');const size=asset.nativeSize;if(size?.length===2&&size.every(n=>Number.isFinite(n)&&n>0)){img.width=size[0];img.height=size[1];if(!zoom&&!asset.cropBox&&!asset.crop){frame.style.aspectRatio=size[0]+"/"+size[1];if(currentIds.has(build.id)&&viewMode!=='Full'){const factor=size[0]/Math.max(...size);frame.classList.add('profile-native-frame');frame.style.width='min('+(100*factor)+'%, '+(76*factor)+'vh)';frame.style.marginInline='auto'}}}img.src=assetURL(asset.file);img.alt=asset.alt;if(!zoom){img.loading='lazy';img.decoding='async'}img.addEventListener('load',requestLeaders,{once:true});
 if(asset.cropBox){const [x,y,w,h]=asset.cropBox,[sw,sh]=asset.sourceSize;frame.style.aspectRatio=w+'/'+h;img.style.width=100*sw/w+'%';img.style.left=-100*x/w+'%';img.style.top=-100*y/h+'%'}
 frame.append(img);return frame
}
function openZoom(asset){const holder=$('zoomFrame');holder.replaceChildren(visualFrame(asset,true));$('zoom').showModal()}
function figure(asset){
 const f=node('figure','visual'),cap=node('figcaption'),buttons=node('div','figure-buttons');buttons.append(button('Enlarge',()=>openZoom(asset)));
 if(asset.cropBox)buttons.append(button('Full Capture',()=>openZoom({...asset,cropBox:undefined,crop:undefined})));
 const provenance=node('details','capture-provenance'),summary=node('summary','','Capture Provenance');provenance.append(summary,node('span','',asset.caption));
 const text=asset.caption.toLowerCase();const mode=text.includes('live')?'Live':/exact.source/.test(text)?'Exact-Source':text.includes('verified')?'Verified':'';
 const fixture=text.includes('synthetic guest')?'Synthetic Guest':text.includes('isolated guest')?'Isolated Guest':text.includes('synthetic')?'Synthetic Fixture':text.includes('fixture')?'Fixture':'';
 const short=[mode,fixture].filter(Boolean).join(' · ');
 const meta=node('div','capture-meta');if(short)meta.append(node('span','capture-status',short));meta.append(provenance);cap.append(meta,buttons);f.append(visualFrame(asset),cap);return f
}
export function hasDistinctDescription(title,description){
 const norm=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
 return Boolean(norm(description)&&norm(description)!==norm(title));
}
function bindReferenceHover(r,state,id,s,screenId,screen){
 const highlight=()=>{if(r.disabled)return;hover={state,id};if(screen)previewReference(id,s,screenId);requestLeaders()},clear=()=>{if(hover?.state===state&&hover.id===id)hover=null;requestLeaders()};
 r.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')highlight()});r.addEventListener('pointerleave',clear);r.addEventListener('focus',()=>{if(r.matches(':focus-visible'))highlight()});r.addEventListener('blur',clear);
}

function termCard(t,s,screen,screenId,number){
 const state=stateFor(s,screenId),chosen=state.selected.has(t.id);
 const r=button('',()=>chooseReference(t,s,screenId),'term'+(chosen?' selected':''));r.id='term-'+t.id;r.dataset.term=t.id;r.setAttribute('aria-pressed',String(chosen));r.setAttribute('aria-label',t.whole?'Whole Screen':'Reference '+t.title);if(t.whole)r.classList.add('whole-screen');
 const ident=node('span','term-ident');if(t.whole||number!==undefined)ident.append(node('span','callout-num',String(t.whole?0:number)));ident.append(node('span','id',t.id));r.append(ident);
 const copy=node('span','term-copy');if(t.screen&&!screen)copy.append(node('span','screen-label',t.path||navigationPath(screenId)||t.screen));copy.append(node('span','term-title',t.title));if(screen&&t.partial)copy.append(node('span','target-view','Partially Visible · Full View'));if(hasDistinctDescription(t.title,t.desc))copy.append(node('span','term-desc',t.desc));r.append(copy);
 if(t.bounds||t.point)r.classList.add('has-target');if(!t.whole&&!targetAvailable(t.id,screenId)){r.classList.add('unavailable-target');r.title=t.unavailableReason||'No fully visible measured target in this release';r.setAttribute('aria-label','Reference '+t.title+' (unavailable: position not measured)');copy.append(node('span','target-view',t.unavailableReason||'Unavailable · Position Not Measured'));if(currentIds.has(build.id))r.disabled=true;}
 if(t.hitRole&&t.hitReason){r.title=t.hitReason;r.setAttribute('aria-description',t.hitReason)}
 bindReferenceHover(r,state,t.id,s,screenId,screen);return r
}
function legendFor(list,s,screen,screenId){
 const legend=node('div','legend');legend.setAttribute('aria-label',screen?screen+' Reference Terms':'Reference Terms');if(!list.length)legend.append(node('div','empty','No matching term. Try an interface name, weapon, effect, or reference ID.'));
 list.forEach((t,i)=>{const source=t.sectionId?sectionsById.get(t.sectionId):s;const id=screenId??t.group,row=termCard(t,source,screen,id,screen?i+1:undefined),related=relatedView(t,id);if(related){const pair=node('div','term-with-route');pair.append(row,related);legend.append(pair)}else legend.append(row)});return legend
}
const NS='http://www.w3.org/2000/svg';
function registerCard(wrap,asset,terms,s,screen,screenId){
 terms=terms.filter(t=>!t.whole);const state=stateFor(s,screenId),fig=figure(asset),legend=legendFor(terms,s,screen,screenId),svg=document.createElementNS(NS,'svg');svg.classList.add('leader-layer');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 const paths=document.createElementNS(NS,'g'),outlines=document.createElementNS(NS,'g');svg.append(paths,outlines);
 const column=node('div','legend-column'),wholeTerm=wholeReference(screenId),whole=termCard(wholeTerm,s,screen,screenId,0);legend.prepend(whole);if(terms.some(t=>!targetAvailable(t.id,screenId)))column.append(node('p','geometry-note','Unavailable references have no verified visible target in this release.'));column.append(legend);

 const left=node('div','capture-column');left.append(fig);wrap.append(left,column,svg);
 const form=node('div','screen-feedback'),heading=node('h4','','Feedback Template'),output=node('pre','feedback-output'),status=node('p','feedback-status'),fallback=node('pre','feedback-output');
 const happened=node('textarea'),expected=node('textarea');happened.rows=3;expected.rows=3;happened.value=state.happened;expected.value=state.expected;
 const happenedLabel=node('label','feedback-label','What Happened'),expectedLabel=node('label','feedback-label','Expected Behavior');
 happenedLabel.append(happened);expectedLabel.append(expected);happened.setAttribute('aria-label','What Happened: '+screen);expected.setAttribute('aria-label','Expected Behavior: '+screen);
 status.setAttribute('role','status');output.setAttribute('aria-label','Feedback References');fallback.hidden=true;
 const actions=node('div','feedback-actions'),add=button('Add',()=>{syncDraft(c);addReferences(state,c.allTerms||c.terms);renderFeedback(c);status.textContent='References updated.'},'add-feedback');
 const copy=button('Copy',async()=>{try{await navigator.clipboard.writeText(feedbackText(c));status.textContent='Copied.';fallback.hidden=true}catch{fallback.textContent=feedbackText(c);fallback.hidden=false;status.textContent='Clipboard unavailable. Select the formatted text manually.'}},'copy-feedback');
 add.setAttribute('aria-label','Add Selected References To Feedback');copy.setAttribute('aria-label','Copy Screen Feedback');actions.append(add,copy);
 const formHeader=node('div','feedback-header');formHeader.append(heading,actions);form.append(formHeader,output,happenedLabel,expectedLabel,status,fallback);left.append(form);
 const frame=fig.querySelector('[data-reference-frame]'),c={fig,legend,svg,paths,outlines,frame,section:s,screen,baseScreen:build.screenNameOverrides?.[screenId]||s.groups?.find(g=>g.id===screenId)?.screen?.name||screen,screenId,state,add,happened,expected,output,copy,fallback,terms:new Map([wholeTerm,...terms].map(t=>[t.id,t]))};
 const group=s.groups?.find(v=>v.id===screenId);if(currentIds.has(build.id)&&group)c.allTerms=new Map([wholeTerm,...allTermsFor(group)].map(t=>[t.id,t]));
 bindCaptureTargets(c);
 bindDraftField(c,'happened');bindDraftField(c,'expected');cards.set(wrap,c);observer.observe(wrap);observer.observe(frame);legend.addEventListener('scroll',requestLeaders,{passive:true});updateCard(c);renderFeedback(c)
}
// Resolve measured targets in capture-local coordinates. Select through the same state path as the legend.
function bindCaptureTargets(c){
 const f=c.frame,terms=[...c.terms.values()];f.classList.add('interactive-capture');
 f.querySelector('img').draggable=false;
 function hit(e){const r=f.getBoundingClientRect();if(!r.width||!r.height)return null;return pickReference(terms,(e.clientX-r.left)*100/r.width,(e.clientY-r.top)*100/r.height)}
 function reveal(t){const row=c.legend.querySelector('[data-term="'+t.id+'"]');if(!row)return;const r=row.getBoundingClientRect(),l=c.legend.getBoundingClientRect();if(r.top<l.top)c.legend.scrollTop+=r.top-l.top-3;else if(r.bottom>l.bottom)c.legend.scrollTop+=r.bottom-l.bottom+3}
 f.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const t=hit(e);f.style.cursor=t?'pointer':'';if(t){if(hover?.state!==c.state||hover.id!==t.id){hover={state:c.state,id:t.id};reveal(t);requestLeaders()}}else if(hover?.state===c.state){hover=null;requestLeaders()}});
 f.addEventListener('pointerleave',()=>{f.style.cursor='';if(hover?.state===c.state){hover=null;requestLeaders()}});
 f.addEventListener('click',e=>{const t=hit(e);if(!t)return;reveal(t);toggleTerm(t,c.section,c.screenId)});
}
function requestLeaders(){if(!leaderFrame)leaderFrame=requestAnimationFrame(drawLeaders)}
export function outlineBoundary(f,w,box,horizontal){
 const left=f.left-w.left,top=f.top-w.top,pad=1.75;
 const x=Math.max(left,left+f.width*box[0]/100-pad),y=Math.max(top,top+f.height*box[1]/100-pad);
 const right=Math.min(left+f.width,left+f.width*(box[0]+box[2])/100+pad),bottom=Math.min(top+f.height,top+f.height*(box[1]+box[3])/100+pad);
 return {rect:{x,y,width:right-x,height:bottom-y},endpoint:horizontal?[right,(y+bottom)/2]:[(x+right)/2,bottom]};
}
function drawLeaders(){
 leaderFrame=0;
 for(const [wrap,c] of cards){
  c.paths.replaceChildren();c.outlines.replaceChildren();c.svg.hidden=true;
  const active=hover?.state===c.state?hover.id:null;
  for(const row of c.legend.querySelectorAll('.term'))row.classList.toggle('reference-hover',row.dataset.term===active);
  if(!showLabels)continue;
  const targets=new Set(c.state.selected);if(active)targets.add(active);if(!targets.size)continue;
  const w=wrap.getBoundingClientRect(),f=c.frame.getBoundingClientRect(),l=c.legend.getBoundingClientRect();if(f.width<1||f.height<1)continue;
  const horizontal=l.left>=f.right-2;
  c.svg.setAttribute('viewBox','0 0 '+w.width+' '+w.height);c.svg.hidden=false;
  for(const id of targets){
   const t=c.terms.get(id);if(!t||t.verified!==true||!t.bounds)continue;
   let tx,ty;
   if(t.bounds){
    const boxes=t.segments?.length?t.segments:[t.bounds];
    const boundaries=boxes.map(b=>outlineBoundary(f,w,b,horizontal));
    for(const boundary of boundaries){const outline=document.createElementNS(NS,'rect');outline.classList.add('target-outline');outline.dataset.reference=id;if(!c.state.selected.has(id))outline.classList.add('active-outline');for(const [key,val] of Object.entries(boundary.rect))outline.setAttribute(key,val);c.outlines.append(outline)}
    const best=boundaries.reduce((a,b)=>a.endpoint[horizontal?0:1]>=b.endpoint[horizontal?0:1]?a:b);[tx,ty]=best.endpoint;
   }
   const row=c.legend.querySelector('[data-term="'+id+'"]');if(!row)continue;const r=row.getBoundingClientRect();if(r.bottom<l.top||r.top>l.bottom)continue;
   let d;
   if(horizontal){
    const sx=r.left-w.left,sy=(Math.max(l.top,r.top)+Math.min(l.bottom,r.bottom))/2-w.top,edge=f.right-w.left,elbow=edge+Math.min(16,Math.max(4,(sx-edge)*.5));
    d='M '+sx+' '+sy+' H '+elbow+' L '+edge+' '+ty+' H '+tx;
   }else{
    const sx=r.right-w.left,sy=(Math.max(l.top,r.top)+Math.min(l.bottom,r.bottom))/2-w.top,edge=f.bottom-w.top,lane=Math.min(w.width-2,(f.right-w.left)+5);
    if(sy<edge)continue;d='M '+sx+' '+sy+' H '+lane+' V '+(edge+4)+' H '+tx+' L '+tx+' '+ty;
   }
   const path=document.createElementNS(NS,'path');path.classList.add('leader-line');if(c.state.selected.has(id))path.classList.add('selected-line');path.dataset.reference=id;path.setAttribute('d',d);c.paths.append(path);
  }
 }
}
// Keep the chapter and outer card mounted while switching real capture states.
// Native dimensions reserve the new image immediately, including slow network.
function refreshCaptureCard(s,screenId,revealId=''){
 const g=s.groups?.find(v=>v.id===screenId),entry=[...cards.entries()].find(([,card])=>card.screenId===screenId);
 if(!g||!entry){layout();return}
 const [wrap,c]=entry,asset=activeAsset(screenId),h=wrap.getBoundingClientRect().height,oldFrame=c.frame,oldFig=c.fig;
 wrap.style.minHeight=h+'px';observer.unobserve(oldFrame);
 const newFig=figure(asset);oldFig.replaceWith(newFig);c.fig=newFig;c.frame=newFig.querySelector('[data-reference-frame]');c.screen=viewName(g);
 const nextTerms=groupTerms(g);c.terms=new Map([wholeReference(screenId),...nextTerms].map(t=>[t.id,t]));
 if(currentIds.has(build.id)){const nextLegend=legendFor(nextTerms,s,c.screen,screenId);nextLegend.prepend(termCard(wholeReference(screenId),s,c.screen,screenId,0));c.legend.replaceChildren(...nextLegend.children);c.legend.scrollTop=0;c.allTerms=new Map([wholeReference(screenId),...allTermsFor(g)].map(t=>[t.id,t]));}
 bindCaptureTargets(c);observer.observe(c.frame);
 if(revealId){const row=c.legend.querySelector('[data-term="'+revealId+'"]');if(row){const r=row.getBoundingClientRect(),l=c.legend.getBoundingClientRect();if(r.top<l.top)c.legend.scrollTop+=r.top-l.top-3;else if(r.bottom>l.bottom)c.legend.scrollTop+=r.bottom-l.bottom+3}}
 for(const button of wrap.parentElement.querySelectorAll('[data-capture-view]'))button.setAttribute('aria-pressed',String(button.dataset.captureView===asset.captureId));
 updateCard(c);renderFeedback(c);updatePager(wrap,asset);requestAnimationFrame(()=>{wrap.style.minHeight='';requestLeaders()});
}

function updatePager(wrap,asset){const select=wrap.parentElement.querySelector('.capture-page-select');if(!select)return;const views=[...select.options];const i=views.findIndex(x=>x.value===asset.captureId);select.value=asset.captureId;const buttons=wrap.parentElement.querySelectorAll('.capture-page-arrow');if(buttons.length){buttons[0].disabled=i<=0;buttons[1].disabled=i>=views.length-1}}
function viewSelector(){if(!currentIds.has(build.id))return;const row=node("div","view-modes");row.setAttribute("aria-label","Capture Viewport");for(const mode of index.viewOrder||["Full","Tablet","Mobile"]){const b=button(mode,()=>{const old=screenFilter;viewMode=mode;if(old&&mode==="Full")screenFilter=fullCounterpart(old);if(old&&mode!=="Full"&&!profilesFor(mode)?.[old]){const match=build.profilePairs?.[old];screenFilter=match&&profilesFor(mode)?.[match]?match:old}layout()},"view-mode");b.setAttribute("aria-pressed",String(viewMode===mode));const profile=index.viewportProfiles?.[mode];if(profile)b.title=profile.description;row.append(b)};chapter.append(row);const choices=orientationChoices(viewMode);if(viewMode!=='Full'&&choices.length>1){const opts=node('div','orientation-modes');opts.setAttribute('aria-label','Capture Orientation');for(const o of choices){const b=button(o==='landscape'?'Landscape':'Portrait',()=>{orientationByMode[viewMode]=o;layout()},'view-mode');b.setAttribute('aria-pressed',String(activeOrientation(viewMode)===o));opts.append(b)}chapter.append(opts)}else if(viewMode==='Mobile')row.append(node('span','orientation-note','Landscape Required'))}
function continueFull(s,g){const selected=[...stateFor(s,g.id).selected].filter(id=>id!==g.id);const pages=build.fullViews?.[g.id]||[],complete=(v,id)=>v.termOverrides?.[id]?.verified===true&&!v.termOverrides[id].partial;const partial=selected.filter(id=>activeAsset(g.id)?.termOverrides?.[id]?.partial);const page=selected.length&&(pages.find(v=>selected.every(id=>complete(v,id)))||partial.map(id=>pages.find(v=>complete(v,id))).find(Boolean));const counterpart=!page&&selected.map(id=>build.fullContinuation?.[id]).find(Boolean);viewMode="Full";screenFilter=page?g.id:counterpart?.screenId||fullCounterpart(g.id);if(page)captureSelection.set(captureKey(g.id),page.captureId);else if(counterpart)captureSelection.set(captureKey(counterpart.screenId),counterpart.captureId);layout();if(counterpart){const card=[...cards.values()].find(c=>c.screenId===counterpart.screenId),row=card?.legend.querySelector('[data-term="'+counterpart.referenceId+'"]');if(row){const r=row.getBoundingClientRect(),l=card.legend.getBoundingClientRect();if(r.top<l.top)card.legend.scrollTop+=r.top-l.top-3;else if(r.bottom>l.bottom)card.legend.scrollTop+=r.bottom-l.bottom+3;hover={state:card.state,id:counterpart.referenceId};requestLeaders()}}}
function menuScreens(s) {
 const allGroups=(s.groups||[]).filter(g=>build.menuImages?.[g.id]);if(!allGroups.length)return false;
 const groups=allGroups.filter(g=>acceptedGroup(g)&&captureOptions(g.id).length);
 const selected=allGroups.find(g=>g.id===screenFilter);
 if(!selected&&!screenFilter)screenFilter=(groups[0]||allGroups[0]).id;
 const active=allGroups.find(g=>g.id===screenFilter)||selected;
 const panels=new Map();for(const g of allGroups){const key=panelFor(g.id)||g.name;if(!panels.has(key))panels.set(key,[]);panels.get(key).push(g)}
 const activePanel=active?panelFor(active.id):(panels.keys().next().value||'');
 const selector=node('section','screen-selector hierarchy-index');selector.id='screen-index';selector.append(node('span','screen-selector-label','PANELS'));
 const panelLinks=node('div','screen-links panel-links');panelLinks.setAttribute('aria-label','Panels');
 for(const [name,members] of panels){const available=members.filter(g=>groups.includes(g));const a=button(name,()=>chooseScreen((available[0]||members[0]).id),'panel-link');a.setAttribute('aria-pressed',String(name===activePanel));a.dataset.panel=name;panelLinks.append(a)}
 selector.append(panelLinks);
 const children=panels.get(activePanel)||[],childLinks=node('div','screen-links child-links');childLinks.setAttribute('aria-label',activePanel+' Views And Tabs');selector.append(node('div','hierarchy-path',activePanel+' › Views And Tabs'));
 const byView=new Map();for(const g of children){const label=navigationFor(g.id)?.view||g.name;if(!byView.has(label))byView.set(label,[]);byView.get(label).push(g)}
 const alternates=[];
 function viewButton(g,label){const available=groups.includes(g),a=button(label+(available?'':' · Full / Other View'),()=>{if(!available){const same=profileTarget(g.id);if(same&&same!==g.id){chooseScreen(same);return}viewMode='Full'}chooseScreen(g.id)},'screen-link');a.dataset.screen='screen:'+g.id;a.setAttribute('aria-label','View Screen: '+navigationPath(g.id)+(navigationFor(g.id)?.variant?' · '+navigationFor(g.id).variant:''));a.setAttribute('aria-pressed',String(screenFilter===g.id));if(!available)a.classList.add('profile-unavailable');return a}
 for(const [label,members] of byView){const primary=members.find(g=>g.id===screenFilter)||members.find(g=>groups.includes(g))||members[0];childLinks.append(viewButton(primary,label));for(const other of members)if(other!==primary)alternates.push(viewButton(other,navLabel(other,members)))}
 selector.append(childLinks);if(active&&navigationFor(active.id)?.exception)selector.append(node('p','profile-availability-note',navigationFor(active.id).exception));if(alternates.length){const details=node('details','alternate-captures');details.append(node('summary','','Other Recorded Captures'));const row=node('div','screen-links child-links');row.append(...alternates);details.append(row);selector.append(details)}
 if(active&&!groups.includes(active)){const unavailable=build.profileOrientationUnavailable?.[viewMode]?.[activeOrientation(viewMode)]?.[active.id];selector.append(node('p','profile-availability-note',unavailable||'This specific view was not captured in the selected profile. Choose its verified Full view or another available profile.'));selector.append(button('Open Verified Full View',()=>{viewMode='Full';chooseScreen(active.id)},'screen-link'));if(viewMode==='Mobile'&&activeOrientation(viewMode)==='portrait'&&build.menuImages?.SR507)selector.append(button('View Actual Phone Rotation Gate',()=>navigateRelated('SR507'),'screen-link'))}
 const toggle=node('label','labels-toggle'),cb=node('input');cb.type='checkbox';cb.checked=showLabels;cb.onchange=()=>{showLabels=cb.checked;requestLeaders()};toggle.append(cb,node('span','','Show Target Outline & Line'));selector.append(toggle,node('p','callout-note',"Select a verified screenshot target or legend reference, then Add."));chapter.append(selector);
 for(const g of groups){
  if(screenFilter!==g.id)continue;
  const asset=activeAsset(g.id),group=node('section','screen-group');group.id='screen-'+g.id;
  const h=node('div','screen-heading'),meta=node('div','screen-actions'),terms=groupTerms(g);meta.append(node('span','screen-count',terms.length+' Reference Terms'));
  h.append(node('h3','',navigationPath(g.id)),meta);if(currentIds.has(build.id)&&viewMode!=='Full'&&allTermsFor(g).some(t=>!asset.termOverrides?.[t.id]?.verified||asset.termOverrides?.[t.id]?.partial)){meta.append(button('View Full',()=>continueFull(s,g),'capture-view'))}
  const views=captureOptions(g.id);if(views.length>1){const picker=node('div','capture-views');picker.setAttribute('aria-label','Capture Page');if(currentIds.has(build.id)){const select=node('select','capture-page-select');select.setAttribute('aria-label',viewMode+' Capture Page');views.forEach((v,i)=>addOption(select,v.captureId,(i+1)+' / '+views.length+(v.captureLabel&&/ · Page/.test(v.captureLabel)?' · '+v.captureLabel.split(' · Page')[0]:'')));select.value=asset.captureId;const go=id=>{captureSelection.set(captureKey(g.id),id);refreshCaptureCard(s,g.id)};select.onchange=()=>go(select.value);for(const [text,delta] of [['←',-1],['→',1]]){const control=button(text,()=>{const i=views.findIndex(v=>v.captureId===activeAsset(g.id)?.captureId);if(views[i+delta])go(views[i+delta].captureId)},'capture-page-arrow');control.setAttribute('aria-label',delta<0?'Previous Capture Page':'Next Capture Page');control.disabled=delta<0?asset===views[0]:asset===views.at(-1);if(delta>0)picker.append(select);picker.append(control)}}else for(const view of views){const item=button(view.captureLabel,()=>{captureSelection.set(captureKey(g.id),view.captureId);refreshCaptureCard(s,g.id)},'capture-view');item.dataset.captureView=view.captureId;item.setAttribute('aria-pressed',String(view.captureId===asset.captureId));picker.append(item)}meta.append(picker)}

  group.append(h);
  const wrap=node('div','layout screen-layout callout-card');registerCard(wrap,asset,terms,s,viewName(g),g.id);group.append(wrap);chapter.append(group)
 }
 return true
}
function layout(){
 hover=null;observer.disconnect();cards.clear();$('buildBadge').textContent=build.label;const commitTime=build.commitTime?new Intl.DateTimeFormat('en-US',{timeZone:index.timezone||undefined,year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'}).format(new Date(build.commitTime)):'';
 $('buildDetail').textContent=build.sourceCommit?'Commit '+build.sourceCommit.slice(0,12)+(commitTime?' · '+commitTime:''):'Release Provenance';
 $('buildProvenance').textContent=[build.sourceCommit?'Full Commit: '+build.sourceCommit:'',build.commitTime?'Commit Timestamp (UTC): '+build.commitTime:'',build.detail].filter(Boolean).join(' · ');
 $('release-provenance').open=false;const items=Array.isArray(build.releaseNotes)&&build.releaseNotes.length?build.releaseNotes:null,notesBody=$('releaseNotesBody');$('openReleaseNotes').hidden=!items&&!build.note;notesBody.replaceChildren();
 const promoted=build.environment==='Canary'&&currentIds.has(build.id)&&data.sets.find(q=>currentIds.has(q.id)&&q.environment==='Production'&&q.version===build.version&&q.sourceCommit===build.sourceCommit);if(promoted)notesBody.append(node('p','','Recorded at Canary release. Production now uses the same verified build.'));
 if(items&&items.length>1){const list=node('ul','release-note-list');for(const item of items)list.append(node('li','',item));notesBody.append(list)}else notesBody.append(node('p','',items?items[0]:build.note||''));
 const categories=visibleSections();nav.replaceChildren();nav.hidden=categories.length<2;$('clearSearch').hidden=!search.value.trim();for(const s of (nav.hidden?[]:categories)){const b=button(s.name,()=>{section=s.id;search.value='';screenFilter='';layout()},s.id===section?'active':'');b.setAttribute('aria-pressed',String(s.id===section));nav.append(b)}
 chapter.replaceChildren();const s=visibleSections().find(v=>v.id===section)||visibleSections()[0];section=s.id;const query=search.value.trim().toLowerCase();
 const list=(query?visibleSections().flatMap(termsFor):termsFor(s)).filter(t=>[t.id,t.title,t.desc,t.section,t.screen,t.path,...(t.aliases||[])].filter(Boolean).join(' ').toLowerCase().includes(query));
 if(query||categories.length>=2){const head=node('div','chapter-head');head.append(node('h2','',query?'Search Results':s.name),node('small','',query?list.length+' Reference Terms':s.subtitle));chapter.append(head)}
 if(build.criticalWarning)chapter.append(node('div','warning',build.criticalWarning));if(!currentIds.has(build.id))chapter.append(node('p','archive-note','Legacy captures are preserved as originally recorded. Historical Tablet/Mobile profiles may be unavailable; original recorded dimensions and reference positions are preserved.'))
 if(query){chapter.append(legendFor(list,s,null,null));return}
 viewSelector();
 const asset=build.images?.[s.id];
 if(asset&&(!screenFilter||screenFilter===s.id)){const shell=node('div','layout callout-card');registerCard(shell,asset,list.filter(t=>t.group===s.id),s,s.name,s.id);chapter.append(shell)}
 const has=menuScreens(s);if(!asset&&!has)chapter.append(node('div','empty','No captured screens in this section for the selected version.'));
 requestLeaders()
}
function chooseSet(id){const next=data.sets.find(x=>x.id===id);if(!next){syncSelectors();return}build=next;syncSelectors();if(!visibleSections().some(s=>s.id===section))section=visibleSections()[0].id;search.value='';screenFilter='';layout()}buildSelect.onchange=()=>chooseSet(buildSelect.value);legacySelect.onchange=()=>chooseSet(legacySelect.value);
search.oninput=()=>{screenFilter='';layout()};$('clearSearch').onclick=()=>{search.value='';screenFilter='';layout()};$('closeZoom').onclick=()=>$('zoom').close();$('openReleaseNotes').onclick=()=>$('releaseNotes').showModal();$('closeReleaseNotes').onclick=()=>$('releaseNotes').close();
window.addEventListener('resize',requestLeaders,{passive:true});window.addEventListener('scroll',requestLeaders,{passive:true,capture:true});layout();
