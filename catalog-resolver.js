// Stable catalog identity is independent of release selection and capture bytes.
export function resolveRelease(index,id,seen=new Set()){
 if(seen.has(id))throw Error('Release base cycle '+id);
 const source=index.sets.find(s=>s.id===id);if(!source)throw Error('Missing release '+id);
 if(!source.baseSet)return {...source,captures:{...source.captures}};
 for(const key of ['environment','version','label','detail','note','revalidationNote'])if(typeof source[key]!=='string'||!source[key].trim())throw Error('Delta release missing '+key);
 const base=resolveRelease(index,source.baseSet,new Set([...seen,id]));
 const inherited={...base.captures},changed=source.captures||{},removed=new Set(source.removeScreens||[]);
 for(const id of removed)delete inherited[id];
 // Reuse only explicitly revalidated unchanged assets, not blind inheritance.
 const verified=new Set(source.revalidatedScreens||[]);
 for(const id of Object.keys(inherited))if(!(id in changed)&&!verified.has(id))throw Error('Unverified capture reuse '+id);
 const captureViews={};for(const [id,views] of Object.entries(base.captureViews||{}))if(id in inherited&&!(id in changed))captureViews[id]=views;
 const fullViews={};for(const [id,views] of Object.entries(base.fullViews||{}))if(id in inherited&&!(id in changed))fullViews[id]=views;
 const profileViews={};for(const [mode,views] of Object.entries(base.profileViews||{}))for(const [id,view] of Object.entries(views))if(id in inherited&&!(id in changed))(profileViews[mode]??={})[id]=view;for(const [mode,views] of Object.entries(source.profileViews||{}))profileViews[mode]={...profileViews[mode],...views};
 const profileOrientationViews={};for(const [mode,orientations] of Object.entries(base.profileOrientationViews||{}))for(const [orientation,views] of Object.entries(orientations))for(const [id,view] of Object.entries(views))if(id in inherited&&!(id in changed))((profileOrientationViews[mode]??={})[orientation]??={})[id]=view;for(const [mode,orientations] of Object.entries(source.profileOrientationViews||{}))for(const [orientation,views] of Object.entries(orientations))(profileOrientationViews[mode]??={})[orientation]={...profileOrientationViews[mode]?.[orientation],...views};
 return {...base,...source,sourceCommit:source.sourceCommit,commitTime:source.commitTime,captures:{...inherited,...changed},captureViews:{...captureViews,...source.captureViews},fullViews:{...fullViews,...source.fullViews},profileViews,profileOrientationViews,inheritedScreens:Object.keys(inherited).filter(id=>!(id in changed))};
}
export function adaptCatalog(catalog,index){
 const sections=catalog.chapters.map(ch=>({...ch,groups:ch.screens.map(id=>{
  const s=catalog.screens[id];return{id,name:[s.name,s.variant].filter(Boolean).join(' · '),short:s.indexLabel,screen:s,terms:s.references.map(r=>catalog.references[r])};
 })}));
 const sets=index.sets.map(raw=>{
  const b=resolveRelease(index,raw.id),menuImages={},captureViews={},fullViews={},profileViews={},profileOrientationViews={};
  for(const [id,cid] of Object.entries(b.captures)){
   const screen=catalog.screens[id];
   const make=(captureId,label='')=>{const capture=index.captures[captureId];if(!capture||capture.screen!==id||!screen)throw Error('Capture/screen mismatch '+id);
    const reused=b.inheritedScreens?.includes(id)||b.revalidatedCaptureIds?.includes(captureId);return {...capture.asset,nativeSize:index.assetSizes?.[capture.asset.file]||capture.asset.nativeSize,caption:capture.asset.caption+(reused?' · Revalidated for '+b.version+': '+b.revalidationNote:''),captureId,screen,captureLabel:label,order:capture.order||null,geometryAudit:capture.geometryAudit||null,termOverrides:capture.placements,hideTerms:screen.references.filter(r=>!(r in capture.placements))};};
   const profileMake=rec=>{const first=make(rec.id,rec.label);if(rec.pages?.length){if(rec.pages[0].id!==rec.id)throw Error('Profile primary capture must be first '+id);first.pages=rec.pages.map(v=>make(v.id,v.label))}return first};
   const variants=b.captureViews?.[id]||[];
   captureViews[id]=variants.length?variants.map(v=>make(v.id,v.label)):[make(cid)];
   if(variants.length){const ids=new Set(captureViews[id].flatMap(a=>Object.keys(a.termOverrides)));for(const a of captureViews[id]){a.hideTerms=screen.references.filter(r=>!ids.has(r));a.termOverrides={...a.termOverrides};for(const r of ids)if(!(r in a.termOverrides))a.termOverrides[r]={verified:false,bounds:null,point:null,geometryEvidence:'Measured in another actual capture view only.'};if(a.order)a.order=[...a.order,...[...ids].filter(r=>!a.order.includes(r))];}}
   if(captureViews[id][0].captureId!==cid)throw Error('Default capture must be first '+id);
   menuImages[id]=captureViews[id][0];
   const full=b.fullViews?.[id]||[];fullViews[id]=full.length?full.map(v=>make(v.id,v.label)):[...captureViews[id]];for(const [mode,profiles] of Object.entries(b.profileViews||{})){const rec=profiles[id];if(rec)(profileViews[mode]??={})[id]=profileMake(rec)}for(const [mode,orientations] of Object.entries(b.profileOrientationViews||{}))for(const [orientation,profiles] of Object.entries(orientations)){const rec=profiles[id];if(rec)((profileOrientationViews[mode]??={})[orientation]??={})[id]=profileMake(rec)}
  }
  return {...b,images:{},menuImages,captureViews,fullViews,profileViews,profileOrientationViews};
 });
 return {...index,sections,sets};
}
export function pickReference(terms,x,y){
 if(x<0||y<0||x>100||y>100)return null;
 const boxes=t=>t.segments?.length?t.segments:[t.bounds];
 const area=t=>boxes(t).reduce((a,b)=>a+b[2]*b[3],0);
 return terms.filter(t=>!t.whole&&t.hitTarget!==false&&t.verified===true&&t.bounds&&boxes(t).some(b=>x>=b[0]&&y>=b[1]&&x<=b[0]+b[2]&&y<=b[1]+b[3]))
 .sort((a,b)=>area(a)-area(b)||a.id.localeCompare(b.id,undefined,{numeric:true}))[0]||null;
}
