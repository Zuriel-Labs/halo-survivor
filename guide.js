const $=id=>document.getElementById(id);
import {adaptCatalog,pickReference} from './catalog-resolver.js?v=ca6ba5f9b91f';
const [catalog,index]=await Promise.all(['reference-catalog.json?v=0dc1b5b25463','guide.json?v=feafbebab613'].map(url=>fetch(url).then(r=>{if(!r.ok)throw Error(r.status);return r.json()})));
const data=adaptCatalog(catalog,index);
document.getElementById('guideBadge').textContent='Guide '+index.guideVersion;
const buildSelect=$('build'),legacySelect=$('legacy'),nav=$('navigation'),search=$('search'),chapter=$('chapter');
let build=data.sets.find(s=>s.id===data.defaultSet)||data.sets[0],section=build.sections?.[0]||data.sections[0].id,screenFilter='',hover=null,showLabels=true,leaderFrame=0;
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
function syncSelectors(){buildSelect.value=currentIds.has(build.id)?build.id:'';legacySelect.value=currentIds.has(build.id)?'':build.id}
syncSelectors();
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function button(label,action,cls=''){const b=node('button',cls,label);b.type='button';b.onclick=action;return b}
function visibleSections(){return (build.sections||data.sections.map(s=>s.id)).map(id=>sectionsById.get(id)).filter(Boolean)}
function captureKey(id){return build.id+'|'+id}
function captureOptions(id){return build.captureViews?.[id]||[build.menuImages?.[id]].filter(Boolean)}
function activeAsset(id){const views=captureOptions(id);return views.find(v=>v.captureId===captureSelection.get(captureKey(id)))||views[0]}
function groupTerms(g){const settings=activeAsset(g.id)||{};const terms=g.terms.filter(t=>!settings.hideTerms?.includes(t.id)).map(t=>({...t,...settings.termOverrides?.[t.id]}));if(settings.order){const order=new Map(settings.order.map((id,i)=>[id,i]));terms.sort((a,b)=>(order.get(a.id)??1e9)-(order.get(b.id)??1e9))}return terms}
export function wholeScreenId(setId,screenId){
 return screenId;
}
function wholeReference(screenId){const old=catalog.screens[screenId]?.legacyKey;return {id:wholeScreenId(build.id,screenId),title:'Whole screen',desc:'',bounds:[0,0,100,100],verified:true,whole:true,aliases:old?[old,build.id+'/'+old+'-00','screen:'+old]:[]}}
function termsFor(s){
 if(!visibleSections().includes(s))return [];
 const base=build.images?.[s.id]?[wholeReference(s.id),...(s.terms||[])]:[];
 return [...base.map(t=>({...t,section:s.name,sectionId:s.id,group:s.id})),...(s.groups||[]).filter(g=>build.menuImages?.[g.id]).flatMap(g=>[wholeReference(g.id),...groupTerms(g)].map(t=>({...t,screen:g.name,section:s.name,sectionId:s.id,group:g.id})))]
}
// Each environment/screen has its own transient selection and durable-in-session draft.
const states=new Map();
export function scopeKey(setId,sectionId,screenId){return JSON.stringify([setId,sectionId,screenId])}
function stateFor(s,screenId){
 const key=scopeKey(build.id,s.id,screenId);
 if(!states.has(key))states.set(key,{selected:new Set(),added:[],happened:'',expected:''});
 return states.get(key);
}
export function toggleReference(state,id){
 if(state.selected.has(id))state.selected.delete(id);else state.selected.add(id)
}
export function addReferences(state,terms){
 state.added=Array.from(state.selected,id=>terms.get(id)).filter(Boolean).map(t=>({id:t.id,title:t.title}));
}
function feedbackContext(c){
 const refs=c.state.added.map(t=>t.id+' — '+t.title);
 return ['Halo Survivor · '+build.version+' · '+build.environment,c.screen,'Screen ID: '+c.screenId,refs.length?'References: '+refs.join('; '):'References: none added'].join('\n')
}
function feedbackText(c){return [feedbackContext(c),'What happened: '+c.state.happened,'Expected behavior: '+c.state.expected].join('\n')}
function renderFeedback(c){
 c.output.textContent=feedbackContext(c);
 const ready=c.state.added.length>0;
 c.copy.disabled=!ready;c.happened.disabled=!ready;c.expected.disabled=!ready;
 if(!c.fallback.hidden)c.fallback.textContent=feedbackText(c);
}
function updateCard(c){
 for(const r of c.legend.querySelectorAll('.term')){const chosen=c.state.selected.has(r.dataset.term);r.classList.toggle('selected',chosen);r.setAttribute('aria-pressed',String(chosen))}
 c.add.disabled=!c.state.selected.size;
 requestLeaders();
}
function toggleTerm(t,s,screenId){
 const state=stateFor(s,screenId);toggleReference(state,t.id);for(const c of cards.values())if(c.state===state)updateCard(c);
}
function chooseReference(t,s,screenId){
 const redirect=()=>{if(t.whole||t.verified===true)return false;const alternate=captureOptions(screenId).find(v=>v.termOverrides?.[t.id]?.verified===true);if(!alternate||alternate.captureId===activeAsset(screenId)?.captureId)return false;captureSelection.set(captureKey(screenId),alternate.captureId);return true};
 if(search.value.trim()&&t.sectionId){section=t.sectionId;screenFilter=t.group;search.value='';const target=sectionsById.get(section);redirect();toggleTerm(t,target,t.group);layout();return}
 const changed=redirect();toggleTerm(t,s,screenId);if(changed)refreshCaptureCard(s,screenId,t.id);
}
function chooseScreen(id){screenFilter=id;search.value='';layout()}
function visualFrame(asset,zoom=false){
 const frame=node('div',asset.cropBox?'screen-crop':asset.crop||'image-frame');frame.dataset.referenceFrame='';
 const img=node('img');const size=asset.nativeSize;if(size?.length===2&&size.every(n=>Number.isFinite(n)&&n>0)){img.width=size[0];img.height=size[1];if(!zoom&&!asset.cropBox&&!asset.crop)frame.style.aspectRatio=size[0]+"/"+size[1]}img.src=asset.file;img.alt=asset.alt;if(!zoom){img.loading='lazy';img.decoding='async'}img.addEventListener('load',requestLeaders,{once:true});
 if(asset.cropBox){const [x,y,w,h]=asset.cropBox,[sw,sh]=asset.sourceSize;frame.style.aspectRatio=w+'/'+h;img.style.width=100*sw/w+'%';img.style.left=-100*x/w+'%';img.style.top=-100*y/h+'%'}
 frame.append(img);return frame
}
function openZoom(asset){const holder=$('zoomFrame');holder.replaceChildren(visualFrame(asset,true));$('zoom').showModal()}
function figure(asset){
 const f=node('figure','visual'),cap=node('figcaption'),buttons=node('div','figure-buttons');buttons.append(button('Enlarge',()=>openZoom(asset)));
 if(asset.cropBox)buttons.append(button('Full capture',()=>openZoom({...asset,cropBox:undefined,crop:undefined})));
 const provenance=node('details','capture-provenance'),summary=node('summary','','Capture provenance');provenance.append(summary,node('span','',asset.caption));
 const text=asset.caption.toLowerCase();const mode=text.includes('live')?'Live':/exact.source/.test(text)?'Exact-source':text.includes('verified')?'Verified':'';
 const fixture=text.includes('synthetic guest')?'synthetic guest':text.includes('isolated guest')?'isolated guest':text.includes('synthetic')?'synthetic fixture':text.includes('fixture')?'fixture':'';
 const short=[mode,fixture].filter(Boolean).join(' · ');
 const meta=node('div','capture-meta');if(short)meta.append(node('span','capture-status',short));meta.append(provenance);cap.append(meta,buttons);f.append(visualFrame(asset),cap);return f
}
export function hasDistinctDescription(title,description){
 const norm=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
 return Boolean(norm(description)&&norm(description)!==norm(title));
}
function bindReferenceHover(r,state,id){
 const highlight=()=>{hover={state,id};requestLeaders()},clear=()=>{if(hover?.state===state&&hover.id===id)hover=null;requestLeaders()};
 r.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')highlight()});r.addEventListener('pointerleave',clear);r.addEventListener('focus',()=>{if(r.matches(':focus-visible'))highlight()});r.addEventListener('blur',clear);
}
function termCard(t,s,screen,screenId,number){
 const state=stateFor(s,screenId),chosen=state.selected.has(t.id);
 const r=button('',()=>chooseReference(t,s,screenId),'term'+(chosen?' selected':''));r.id='term-'+t.id;r.dataset.term=t.id;r.setAttribute('aria-pressed',String(chosen));r.setAttribute('aria-label',t.whole?'Whole screen':'Reference '+t.title);if(t.whole)r.classList.add('whole-screen');
 const ident=node('span','term-ident');if(t.whole||number!==undefined)ident.append(node('span','callout-num',String(t.whole?0:number)));ident.append(node('span','id',t.id));r.append(ident);
 const copy=node('span','term-copy');if(t.screen&&!screen)copy.append(node('span','screen-label',t.screen));copy.append(node('span','term-title',t.title));if(hasDistinctDescription(t.title,t.desc))copy.append(node('span','term-desc',t.desc));r.append(copy);
 if(t.bounds||t.point)r.classList.add('has-target');if(!t.whole&&t.verified!==true){const alternate=captureOptions(screenId).find(v=>v.termOverrides?.[t.id]?.verified===true);r.classList.add('approximate-target');if(alternate){r.title='Shown in '+alternate.captureLabel;r.setAttribute('aria-label','Reference '+t.title+' (shown in '+alternate.captureLabel+')');copy.append(node('span','target-view',alternate.captureLabel));}else{r.title='Position not measured; legend only';r.setAttribute('aria-label','Reference '+t.title+' (position unverified)')}}
 bindReferenceHover(r,state,t.id);return r
}
function legendFor(list,s,screen,screenId){
 const legend=node('div','legend');legend.setAttribute('aria-label',screen?screen+' reference terms':'Reference terms');if(!list.length)legend.append(node('div','empty','No matching term. Try an interface name, weapon, effect, or reference ID.'));
 list.forEach((t,i)=>{const source=t.sectionId?sectionsById.get(t.sectionId):s;legend.append(termCard(t,source,screen,screenId??t.group,screen?i+1:undefined))});return legend
}
const NS='http://www.w3.org/2000/svg';
function registerCard(wrap,asset,terms,s,screen,screenId){
 terms=terms.filter(t=>!t.whole);const state=stateFor(s,screenId),fig=figure(asset),legend=legendFor(terms,s,screen,screenId),svg=document.createElementNS(NS,'svg');svg.classList.add('leader-layer');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 const paths=document.createElementNS(NS,'g'),outlines=document.createElementNS(NS,'g');svg.append(paths,outlines);
 const column=node('div','legend-column'),wholeTerm=wholeReference(screenId),whole=termCard(wholeTerm,s,screen,screenId,0);legend.prepend(whole);if(terms.some(t=>t.verified!==true))column.append(node('p','geometry-note',terms.some(t=>t.verified===true)?'Only measured, visible targets have outlines.':'Positions not independently measured. Legend selection only.'));column.append(legend);

 const left=node('div','capture-column');left.append(fig);wrap.append(left,column,svg);
 const form=node('div','screen-feedback'),heading=node('h4','','Feedback template'),output=node('pre','feedback-output'),status=node('p','feedback-status'),fallback=node('pre','feedback-output');
 const happened=node('textarea'),expected=node('textarea');happened.rows=3;expected.rows=3;happened.value=state.happened;expected.value=state.expected;
 const happenedLabel=node('label','feedback-label','What happened'),expectedLabel=node('label','feedback-label','Expected behavior');
 happenedLabel.append(happened);expectedLabel.append(expected);happened.setAttribute('aria-label','What happened: '+screen);expected.setAttribute('aria-label','Expected behavior: '+screen);
 status.setAttribute('role','status');output.setAttribute('aria-label','Feedback references');fallback.hidden=true;
 const actions=node('div','feedback-actions'),add=button('Add',()=>{addReferences(state,c.terms);renderFeedback(c);status.textContent='References updated.'},'add-feedback');
 const copy=button('Copy',async()=>{try{await navigator.clipboard.writeText(feedbackText(c));status.textContent='Copied.';fallback.hidden=true}catch{fallback.textContent=feedbackText(c);fallback.hidden=false;status.textContent='Clipboard unavailable. Select the formatted text manually.'}},'copy-feedback');
 add.setAttribute('aria-label','Add selected references to feedback');copy.setAttribute('aria-label','Copy screen feedback');actions.append(add,copy);
 const formHeader=node('div','feedback-header');formHeader.append(heading,actions);form.append(formHeader,output,happenedLabel,expectedLabel,status,fallback);left.append(form);
 const frame=fig.querySelector('[data-reference-frame]'),c={fig,legend,svg,paths,outlines,frame,section:s,screen,screenId,state,add,happened,expected,output,copy,fallback,terms:new Map([wholeTerm,...terms].map(t=>[t.id,t]))};
 bindCaptureTargets(c);
 happened.addEventListener('input',()=>{state.happened=happened.value;renderFeedback(c)});expected.addEventListener('input',()=>{state.expected=expected.value;renderFeedback(c)});cards.set(wrap,c);observer.observe(wrap);observer.observe(frame);legend.addEventListener('scroll',requestLeaders,{passive:true});updateCard(c);renderFeedback(c)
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
    const boundary=outlineBoundary(f,w,t.bounds,horizontal),outline=document.createElementNS(NS,'rect');
    outline.classList.add('target-outline');outline.dataset.reference=id;if(!c.state.selected.has(id))outline.classList.add('active-outline');
    for(const [key,val] of Object.entries(boundary.rect))outline.setAttribute(key,val);
    c.outlines.append(outline);[tx,ty]=boundary.endpoint;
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
 const [wrap,c]=entry,asset=activeAsset(screenId),oldScroll=c.legend.scrollTop,h=wrap.getBoundingClientRect().height;
 wrap.style.minHeight=h+'px';observer.unobserve(wrap);observer.unobserve(c.frame);cards.delete(wrap);hover=null;
 wrap.replaceChildren();registerCard(wrap,asset,groupTerms(g),s,g.name+(asset.captureLabel?' · '+asset.captureLabel:''),screenId);
 const next=cards.get(wrap);next.legend.scrollTop=oldScroll;
 if(revealId){const row=next.legend.querySelector('[data-term="'+revealId+'"]');if(row){const r=row.getBoundingClientRect(),l=next.legend.getBoundingClientRect();if(r.top<l.top)next.legend.scrollTop+=r.top-l.top-3;else if(r.bottom>l.bottom)next.legend.scrollTop+=r.bottom-l.bottom+3}}
 for(const button of wrap.parentElement.querySelectorAll('[data-capture-view]'))button.setAttribute('aria-pressed',String(button.dataset.captureView===asset.captureId));
 requestAnimationFrame(()=>{wrap.style.minHeight='';requestLeaders()});
}
function menuScreens(s) {
 const groups=(s.groups||[]).filter(g=>build.menuImages?.[g.id]);if(!groups.length)return false;
 const selector=node('section','screen-selector');selector.id='screen-index';selector.append(node('span','screen-selector-label','SCREEN INDEX'));
 const tabs=node('div','screen-links');const all=button('All screens',()=>chooseScreen(''),'screen-link');all.setAttribute('aria-pressed',String(!screenFilter));tabs.append(all);if(build.images?.[s.id]){const b=button('Overview',()=>chooseScreen(s.id),'screen-link');b.setAttribute('aria-pressed',String(screenFilter===s.id));tabs.append(b)}for(const g of groups){const a=button(g.short||g.name,()=>chooseScreen(g.id),'screen-link');a.dataset.screen='screen:'+g.id;a.setAttribute('aria-label','View screen: '+g.name);a.setAttribute('aria-pressed',String(screenFilter===g.id));tabs.append(a)}selector.append(tabs);
 const toggle=node('label','labels-toggle'),cb=node('input');cb.type='checkbox';cb.checked=showLabels;cb.onchange=()=>{showLabels=cb.checked;requestLeaders()};toggle.append(cb,node('span','','Show target outline & line'));selector.append(toggle,node('p','callout-note',"Select a verified screenshot target or legend reference, then Add."));chapter.append(selector);
 for(const g of groups){
  if(screenFilter&&screenFilter!==g.id)continue;
  const asset=activeAsset(g.id),group=node('section','screen-group');group.id='screen-'+g.id;
  const h=node('div','screen-heading'),meta=node('div','screen-actions'),terms=groupTerms(g);meta.append(node('span','screen-count',terms.length+' reference terms'));
  h.append(node('h3','',g.name),meta);
  const views=captureOptions(g.id);if(views.length>1){const picker=node('div','capture-views');picker.setAttribute('aria-label','Capture view');for(const view of views){const item=button(view.captureLabel,()=>{captureSelection.set(captureKey(g.id),view.captureId);refreshCaptureCard(s,g.id)},'capture-view');item.dataset.captureView=view.captureId;item.setAttribute('aria-pressed',String(view.captureId===asset.captureId));picker.append(item)}meta.append(picker);}
  group.append(h);
  const wrap=node('div','layout screen-layout callout-card');registerCard(wrap,asset,terms,s,g.name+(asset.captureLabel?' · '+asset.captureLabel:''),g.id);group.append(wrap);chapter.append(group)
 }
 return true
}
function layout(){
 hover=null;observer.disconnect();cards.clear();$('buildBadge').textContent=build.label;const commitTime=build.commitTime?new Intl.DateTimeFormat('en-US',{timeZone:index.timezone||undefined,year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'}).format(new Date(build.commitTime)):'';
 $('buildDetail').textContent=build.sourceCommit?'Commit '+build.sourceCommit.slice(0,12)+(commitTime?' · '+commitTime:''):'Release provenance';
 $('buildProvenance').textContent=[build.sourceCommit?'Full commit: '+build.sourceCommit:'',build.commitTime?'Commit timestamp (UTC): '+build.commitTime:'',build.detail].filter(Boolean).join(' · ');
 $('release-provenance').open=false;
 nav.replaceChildren();for(const s of visibleSections()){const b=button(s.name,()=>{section=s.id;search.value='';screenFilter='';layout()},s.id===section?'active':'');b.setAttribute('aria-pressed',String(s.id===section));nav.append(b)}
 chapter.replaceChildren();const s=sectionsById.get(section)||visibleSections()[0];section=s.id;const query=search.value.trim().toLowerCase();
 const list=(query?visibleSections().flatMap(termsFor):termsFor(s)).filter(t=>[t.id,t.title,t.desc,t.section,t.screen,...(t.aliases||[])].filter(Boolean).join(' ').toLowerCase().includes(query));
 const head=node('div','chapter-head');head.append(node('h2','',query?'Search results':s.name),node('small','',query?list.length+' reference terms':s.subtitle));chapter.append(head);
 if(build.note)chapter.append(node('div','warning',build.note));if(!currentIds.has(build.id))chapter.append(node('p','archive-note','Legacy captures are preserved as originally recorded. Some earlier plates contain baked-in numbering; new live leader lines use only the stored reference positions.'))
 if(query){chapter.append(legendFor(list,s,null,null));return}
 const asset=build.images?.[s.id];
 if(asset&&(!screenFilter||screenFilter===s.id)){const shell=node('div','layout callout-card');registerCard(shell,asset,list.filter(t=>t.group===s.id),s,s.name,s.id);chapter.append(shell)}
 const has=menuScreens(s);if(!asset&&!has)chapter.append(node('div','empty','No captured screens in this section for the selected version.'));
 requestLeaders()
}
function chooseSet(id){const next=data.sets.find(x=>x.id===id);if(!next){syncSelectors();return}build=next;syncSelectors();if(!visibleSections().some(s=>s.id===section))section=visibleSections()[0].id;search.value='';screenFilter='';layout()}buildSelect.onchange=()=>chooseSet(buildSelect.value);legacySelect.onchange=()=>chooseSet(legacySelect.value);
search.oninput=()=>{screenFilter='';layout()};$('closeZoom').onclick=()=>$('zoom').close();
window.addEventListener('resize',requestLeaders,{passive:true});window.addEventListener('scroll',requestLeaders,{passive:true,capture:true});layout();
