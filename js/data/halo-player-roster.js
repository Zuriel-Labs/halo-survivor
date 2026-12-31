/* Player-only roster projection. Never append to the original enemy DEX. */
G.PlayerRoster=(()=>{
 const data=G.HaloRosterData, list=data.profiles.map(p=>Object.freeze({...p})), ids=new Map(list.map(p=>[p.dex,p]));
 const forms=new Map(data.overcharge.map(f=>[f.id,Object.freeze({...f,artKey:f.visual.toLowerCase()})]));
 const categories=['Core','Specialist Armor I','Specialist Armor II','Advanced Armor I','Advanced Armor II'];
 const profile=d=>ids.get(Number(d))||null, resolve=d=>profile(d)?.dex||data.legacyMapping[d]||null;
 const form=d=>forms.get(parseInt(String(d),10))||null;
 const matches=(legacy,d)=>Number(legacy)===Number(d)||resolve(legacy)===Number(d);
 // Preserve actual collision and animation timing of the qualified donor;
 // new art is drawn from the independent authored canonical 32px family.
 for(const p of list){
   const donor=G.DEX_BY[p.legacyDonor], m=G.SPRITE_META[p.legacyDonor];
   if(!donor||!m)throw Error('Missing curated armor source '+p.dex);
   G.DEX_BY[p.dex]={...donor,...p,leg:false,starter:false};
   G.SPRITE_META[p.dex]={...structuredClone(m),sh:1,sm:undefined,sa:undefined};
 }
 const records=Object.freeze(list.map(p=>G.DEX_BY[p.dex]));
 const belongs=(p,gen)=>p?.bannerGens?.includes(Number(gen))===true;
 const byCategory=cat=>records.filter(p=>p.category===cat);
 const ownedForms=(d,save=G.DB?.save)=>!profile(d)?[]:(G.PLAYER_MEGAS||[]).filter(f=>matches(f.dex,d)&&form(f.dex)&&G.MegaForms?.owns(f.key)).sort((a,b)=>Number(b.dex===save?.legacyPartner)-Number(a.dex===save?.legacyPartner)||a.dex-b.dex);
 const historicalBase=(d,save=G.DB?.save)=>{
   const p=profile(d);if(!p)return Number(d);
   for(const old of [save?.legacyPartner,save?.legacyStarter])if(old&&resolve(old)===Number(d))return Number(old);
   const retained=save?.rosterMigration?.entries?.find(x=>x[1]===Number(d)&&x[2]===0&&x[8]===1);
   return retained?Number(retained[0]):p.legacyDonor;
 };
 const evolutionLine=(d,save)=>{const origin=historicalBase(d,save),line=G.EVOLUTIONS?.[origin];
   return profile(d)&&line?[Number(d),Number(d),Number(d)]:line||null;
 };
 const signatureStart=(d,save)=>{const p=profile(d);if(!p)return null;
   return ownedForms(d,save).map(f=>G.MegaSignatures?.lookup(f.key)?.baseMoveId).find(m=>m&&G.Moves.poolFor(G.DEX_BY[d]).includes(m))||null;
 };
 const acquire=d=>{const id=resolve(d);if(!id)throw Error('Unknown player armor identity');return id;};
 return Object.freeze({records,categories:Object.freeze(categories),profile,resolve,form,matches,belongs,byCategory,acquire,ownedForms,signatureStart,historicalBase,evolutionLine});
})();
