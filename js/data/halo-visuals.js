/* Presentation aliases for the full original Dex. All identities, stats,
   types, moves, rarity, forms, frames and original simulation remain intact.
   Only four Spartan variants and one scout family are authored so far. */
G.HaloVisuals=(()=>{
 const styles=['mark-v','mark-vi','mark-vi-h3','mark-vi-h4'];
 const names=['Mark V','Mark VI','Mark VI · H3','Mark VI · H4'];
 const prior={'mkv':'mark-v','mkvi':'mark-vi','mkvi-h3':'mark-vi-h3','mkvi-h4':'mark-vi-h4'};
 const baseId=dex=>parseInt(String(dex),10);
 function isStarter(dex){return !!G.STARTER_BY?.[baseId(dex)]||G.FIRST_PARTNER?.extra?.includes(baseId(dex));}
 function skin(dex){
  const id=baseId(dex),save=G.DB?.save;
  if(id===save?.partner&&prior[save?.haloArmor])return prior[save.haloArmor];
  const offered=save?.firstPartner?.ids?.indexOf(id);if(Number.isInteger(offered)&&offered>=0)return styles[offered%styles.length];
  return isStarter(id)?styles[Math.abs(id)%styles.length]:'scout';
 }
 function label(dex){
  const id=baseId(dex),s=skin(dex),n=styles.indexOf(s);
  return n>=0?'Spartan '+names[n]+' · '+String(id).padStart(4,'0'):'Covenant Unit '+String(id).padStart(4,'0');
 }
 function source(dex,anim){const a=['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'].includes(anim)?anim:'Idle';return 'assets/halo/sprites/'+skin(dex)+'/'+a+'.png';}
 function portrait(dex){return 'assets/halo/sprites/'+skin(dex)+'/portrait.png';}
 return {skin,label,isStarter,source,portrait};
})();
