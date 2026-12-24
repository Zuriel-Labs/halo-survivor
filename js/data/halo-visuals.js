/* Presentation aliases for the full original Dex. All identities, stats,
   types, moves, rarity, forms, frames and original simulation remain intact.
   Only four Spartan variants and one scout family are authored so far. */
G.HaloVisuals=(()=>{
 const styles=['mark-v','mark-vi','mark-vi-h3','mark-vi-h4'];
 const names=['Mark V (CE)','Mark VI (H2)','Mark VI (H3)','Mark VI (H4)'];
 const prior={'mkv':'mark-v','mkvi':'mark-vi','mkvi-h3':'mark-vi-h3','mkvi-h4':'mark-vi-h4'};
 const baseId=dex=>parseInt(String(dex),10);
 function isStarter(dex){return !!G.STARTER_BY?.[baseId(dex)]||G.FIRST_PARTNER?.extra?.includes(baseId(dex));}
 // An actor can keep the same armor through its original species/upgrade forms.
 // UI calls may identify an issued suit independently of a battlefield enemy.
 function skin(dex,role=''){
  const support={meowth:'odst',snorlax:'quartermaster',ditto:'arbiter',hypno:'intel-officer',lost:'odst'};
  if(typeof role==='string'&&role.startsWith('npc:')&&support[role.slice(4)])return 'npc-'+support[role.slice(4)];
  if(role==='enemy'||role==='boss')return 'scout';
  const id=baseId(dex),save=G.DB?.save;
  const issuing=typeof role==='string'&&role.startsWith('player:');
  const issuer=issuing?baseId(role.slice(7)):id;
  if(issuer===save?.partner&&prior[save?.haloArmor])return prior[save.haloArmor];
  const offered=save?.firstPartner?.ids?.indexOf(issuer);if(Number.isInteger(offered)&&offered>=0)return styles[offered%styles.length];
  return issuing||role==='armor'||isStarter(id)?styles[Math.abs(Number.isFinite(issuer)?issuer:0)%styles.length]:'scout';
 }
 function label(dex,role='armor'){
  const id=baseId(dex),s=skin(dex,role),n=styles.indexOf(s);
  return n>=0?'Spartan '+names[n]+' · S'+String(id).padStart(4,'0'):(role==='boss'?'Covenant Commander ':'Covenant Scout ')+String(id).padStart(4,'0');
 }
 function source(dex,anim,role=''){const sc=skin(dex,role),a=sc.startsWith('npc-')?(role==='npc:lost'&&anim==='Walk'?'Walk':'Idle'):['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'].includes(anim)?anim:'Idle';return 'assets/halo/sprites/'+sc+'/'+a+'.png';}
 function portrait(dex,role='armor'){return 'assets/halo/sprites/'+skin(dex,role)+'/portrait.png';}
 return {skin,label,isStarter,source,portrait};
})();
