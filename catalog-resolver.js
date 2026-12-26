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
 return {...base,...source,sourceCommit:source.sourceCommit,commitTime:source.commitTime,captures:{...inherited,...changed},captureViews:{...captureViews,...source.captureViews},inheritedScreens:Object.keys(inherited).filter(id=>!(id in changed))};
}
export function adaptCatalog(catalog,index){
 const sections=catalog.chapters.map(ch=>({...ch,groups:ch.screens.map(id=>{
  const s=catalog.screens[id];return{id,name:[s.name,s.variant].filter(Boolean).join(' · '),short:s.indexLabel,screen:s,terms:s.references.map(r=>catalog.references[r])};
 })}));
 const sets=index.sets.map(raw=>{
  const b=resolveRelease(index,raw.id),menuImages={},captureViews={};
  for(const [id,cid] of Object.entries(b.captures)){
   const screen=catalog.screens[id];
   const make=(captureId,label='')=>{const capture=index.captures[captureId];if(!capture||capture.screen!==id||!screen)throw Error('Capture/screen mismatch '+id);
    const reused=b.inheritedScreens?.includes(id);return {...capture.asset,nativeSize:index.assetSizes?.[capture.asset.file]||capture.asset.nativeSize,caption:capture.asset.caption+(reused?' · Revalidated for '+b.version+': '+b.revalidationNote:''),captureId,screen,captureLabel:label,order:capture.order||null,geometryAudit:capture.geometryAudit||null,termOverrides:capture.placements,hideTerms:screen.references.filter(r=>!(r in capture.placements))};};
   const variants=b.captureViews?.[id]||[];
   captureViews[id]=variants.length?variants.map(v=>make(v.id,v.label)):[make(cid)];
   if(variants.length){const ids=new Set(captureViews[id].flatMap(a=>Object.keys(a.termOverrides)));for(const a of captureViews[id]){a.hideTerms=screen.references.filter(r=>!ids.has(r));a.termOverrides={...a.termOverrides};for(const r of ids)if(!(r in a.termOverrides))a.termOverrides[r]={verified:false,bounds:null,point:null,geometryEvidence:'Measured in another actual capture view only.'};if(a.order)a.order=[...a.order,...[...ids].filter(r=>!a.order.includes(r))];}}
   if(captureViews[id][0].captureId!==cid)throw Error('Default capture must be first '+id);
   menuImages[id]=captureViews[id][0];
  }
  return {...b,images:{},menuImages,captureViews};
 });
 return {...index,sections,sets};
}
export function pickReference(terms,x,y){
 if(x<0||y<0||x>100||y>100)return null;
 return terms.filter(t=>!t.whole&&t.hitTarget!==false&&t.verified===true&&t.bounds&&x>=t.bounds[0]&&y>=t.bounds[1]&&x<=t.bounds[0]+t.bounds[2]&&y<=t.bounds[1]+t.bounds[3])
 .sort((a,b)=>a.bounds[2]*a.bounds[3]-b.bounds[2]*b.bounds[3]||a.id.localeCompare(b.id,undefined,{numeric:true}))[0]||null;
}
