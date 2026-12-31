/* Presentation aliases for the full original Dex. All identities, stats,
   types, moves, rarity, forms, frames and original simulation remain intact.
   Enemy visual families are assigned deterministically while preserving original IDs, waves and behaviors. */
G.HaloVisuals=(()=>{
 const styles=['mark-v','mark-vi','mark-vi-h3','mark-vi-h4'];
 const names=['Mark V','Mark VI','Mark VI','Mark VI MOD'];
 const prior={'mkv':'mark-v','mkvi':'mark-vi','mkvi-h3':'mark-vi-h3','mkvi-h4':'mark-vi-h4'};
 const baseId=dex=>parseInt(String(dex),10);
 const enemyArt = Object.freeze({"aggressor-sentinel":{"height":20,"label":"Aggressor Sentinel"},"banished-hunter":{"height":45,"label":"Banished Hunter"},"brute-chieftain":{"height":39,"label":"Brute Chieftain"},"brute-combat-form":{"height":38,"label":"Brute Combat Form"},"brute-jump-pack":{"height":37,"label":"Brute Jump Pack"},"brute-minor":{"height":36,"label":"Brute Minor"},"carrier-form":{"height":26,"label":"Carrier Form"},"crawler-alpha":{"height":25,"label":"Crawler Alpha"},"drone":{"height":22,"label":"Drone"},"elite-combat-form":{"height":33,"label":"Elite Combat Form"},"elite-major":{"height":32,"label":"Elite Major"},"elite-minor":{"height":32,"label":"Elite Minor"},"elite-ranger":{"height":32,"label":"Elite Ranger"},"elite-zealot":{"height":34,"label":"Elite Zealot"},"enforcer-sentinel":{"height":35,"label":"Enforcer Sentinel"},"engineer":{"height":28,"label":"Engineer"},"flood-juggernaut":{"height":48,"label":"Flood Juggernaut"},"grunt-heavy":{"height":24,"label":"Grunt Heavy"},"grunt-minor":{"height":21,"label":"Grunt Minor"},"grunt-mule":{"height":26,"label":"Grunt Mule"},"harbinger":{"height":40,"label":"Harbinger"},"human-combat-form":{"height":30,"label":"Human Combat Form"},"hunter":{"height":45,"label":"Hunter"},"infection-form":{"height":13,"label":"Infection Form"},"jackal":{"height":28,"label":"Jackal"},"knight-commander":{"height":41,"label":"Knight Commander"},"monitor":{"height":15,"label":"Monitor"},"promethean-crawler":{"height":22,"label":"Promethean Crawler"},"promethean-knight":{"height":39,"label":"Promethean Knight"},"promethean-soldier":{"height":32,"label":"Promethean Soldier"},"promethean-watcher":{"height":20,"label":"Promethean Watcher"},"ranged-form":{"height":34,"label":"Ranged Form"},"skirmisher":{"height":28,"label":"Skirmisher"},"skirmisher-major":{"height":29,"label":"Skirmisher Major"},"stalker-form":{"height":23,"label":"Stalker Form"},"tank-form":{"height":44,"label":"Tank Form"}});
 const available=key=>!!enemyArt[key];
 const bossRole=role=>role==='boss'||String(role).startsWith('boss:');
 const enemyRole=role=>role==='enemy'||bossRole(role)||String(role).startsWith('enemy:');
 const spec=(dex,role='')=>enemyArt[skin(dex,role)]||null;
 function visualScale(dex,role,scale=1){const a=spec(dex,role);return bossRole(role)?(a?Math.max(1,Math.min(2,56/a.height)):2):scale;}
 function enemyFamily(dex,behavior='chase',boss=false){
  const id=baseId(dex),mon=G.DEX_BY?.[id]||{},gen=mon.gen||1,hover=Boolean(G.Sprites?.hovers(dex)),role=String(behavior);
  const mixed=(id*2654435761)>>>0;
  const cov={chase:mon.bst<340?['grunt-minor','grunt-heavy']:['elite-minor','elite-major','brute-minor','grunt-heavy'],charger:['elite-major','brute-minor','grunt-heavy'],runner:['skirmisher','skirmisher-major'],ranged:['jackal','grunt-heavy','elite-ranger'],fan:['jackal','elite-ranger'],beamer:['elite-zealot','grunt-heavy'],zoner:['elite-zealot','jackal'],jumper:['brute-jump-pack','skirmisher'],tank:['hunter','banished-hunter'],healer:['engineer'],shielder:['jackal','engineer'],summoner:['grunt-mule','elite-major'],bomber:['grunt-heavy']};
  const flood={chase:['infection-form','human-combat-form','elite-combat-form','brute-combat-form'],runner:['stalker-form'],charger:['stalker-form','brute-combat-form'],jumper:['stalker-form'],ranged:['ranged-form'],fan:['ranged-form'],beamer:['ranged-form'],zoner:['ranged-form'],tank:['tank-form'],bomber:['carrier-form'],summoner:['carrier-form'],healer:['promethean-watcher','engineer'],shielder:['promethean-watcher','engineer']};
  const forerunner={chase:['promethean-crawler','crawler-alpha','promethean-soldier'],runner:['crawler-alpha'],charger:['promethean-knight'],jumper:['promethean-knight'],ranged:['promethean-soldier'],fan:['promethean-soldier'],beamer:['promethean-knight','promethean-soldier'],zoner:['promethean-soldier'],tank:['promethean-knight'],healer:['promethean-watcher'],shielder:['promethean-watcher'],summoner:['promethean-watcher'],bomber:['crawler-alpha']};
  let faction=gen>=8?'forerunner':gen===6||gen===7?'flood':'covenant';
  if(hover&&!boss){
   const support=['healer','shielder','summoner'].includes(role),heavy=['ranged','beamer','fan','zoner'].includes(role);
   return choose(faction==='forerunner'?(support?['promethean-watcher']:heavy?['enforcer-sentinel','aggressor-sentinel']:['aggressor-sentinel','promethean-watcher']):
      (support?['engineer']:heavy?['elite-ranger','drone']:['drone','elite-ranger']),['scout']);
  }
  const table=faction==='forerunner'?forerunner:faction==='flood'?flood:cov;
  let candidates=table[role]||table.chase;
  if(boss){
   if(id===493)candidates=['monitor'];
   else if(id===150||(mon.leg&&gen>=8&&id%3===0))candidates=['harbinger','elite-zealot','brute-chieftain'];
   else if(faction==='flood')candidates=role==='ranged'?['ranged-form']:['flood-juggernaut','tank-form'];
   else if(faction==='forerunner')candidates=role==='ranged'?['enforcer-sentinel']:['knight-commander','promethean-knight'];
   else candidates=role==='ranged'?['elite-ranger','hunter','banished-hunter']:['brute-chieftain','hunter','elite-zealot'];
  }
  const fallback=role==='ranged'||role==='fan'||role==='shielder'||role==='beamer'||role==='zoner'?['jackal','grunt-heavy']:role==='runner'||role==='jumper'?['skirmisher']:boss?['grunt-heavy','jackal']:['grunt-minor','grunt-heavy','skirmisher'];
  return choose(candidates,fallback);
  function choose(primary,backup){let keys=primary.filter(available);if(!keys.length)keys=backup.filter(available);return keys.length?keys[mixed%keys.length]:'scout';}
 }
 function enemyVisualRole(dex,behavior,boss){return (boss?'boss:':'enemy:')+enemyFamily(dex,behavior,boss);}
 function isStarter(dex){return !!G.STARTER_BY?.[baseId(dex)]||G.FIRST_PARTNER?.extra?.includes(baseId(dex));}
 // An actor can keep the same armor through its original species/upgrade forms.
 // UI calls may identify an issued suit independently of a battlefield enemy.
 function skin(dex,role=''){
  const support={meowth:'odst',snorlax:'quartermaster',ditto:'arbiter',hypno:'intel-officer',lost:'odst'};
  if(typeof role==='string'&&role.startsWith('npc:')&&support[role.slice(4)])return 'npc-'+support[role.slice(4)];
  if(enemyRole(role)){
   const chosen=String(role).split(':')[1];
   if(chosen==='scout'||chosen&&available(chosen))return chosen;
   const id=baseId(dex),mon=G.DEX_BY?.[id],ordinary=G.Enemies?.resumeDef?.(id,0)?.behavior||'chase',boss=bossRole(role);
   const nativeRole=boss?(ordinary==='ranged'?'ranged':((mon?.spd-78)/0.42>90?'charger':'chase')):ordinary;
   return enemyFamily(dex,nativeRole,boss);
  }
  const id=baseId(dex),save=G.DB?.save;
  const module=String(dex).includes('/f/')&&G.PlayerRoster?.form(dex);if(module)return module.artKey;
  const issuing=typeof role==='string'&&role.startsWith('player:');
  const issuer=issuing?baseId(role.slice(7)):id;
  const profile=G.PlayerRoster?.profile(issuer)||G.PlayerRoster?.profile(id);if(profile)return profile.artKey;
  if(issuer===save?.partner&&prior[save?.haloArmor])return prior[save.haloArmor];
  const offered=save?.firstPartner?.ids?.indexOf(issuer);if(Number.isInteger(offered)&&offered>=0)return styles[offered%styles.length];
  return issuing||role==='armor'||isStarter(id)?styles[Math.abs(Number.isFinite(issuer)?issuer:0)%styles.length]:'scout';
 }
 function label(dex,role='armor'){
  const npcKeys={meowth:'obj.meowth',snorlax:'obj.snorlax',ditto:'obj.ditto',hypno:'hypno.title',lost:'life.map.k.lost'};
  const npc=typeof role==='string'&&role.startsWith('npc:')?npcKeys[role.slice(4)]:null;
  if(npc)return G.L(npc);
  const id=baseId(dex),s=skin(dex,role),n=styles.indexOf(s);
  if(!enemyRole(role)){const form=String(dex).includes('/f/')&&G.PlayerRoster?.form(dex);if(form)return form.name;const p=G.PlayerRoster?.profile(id);if(p)return p.name;}
  if(!G.DEX_BY?.[id]&&!enemyRole(role))return G.L('halo.entity.unknown');
  return n>=0?'Spartan '+names[n]:enemyArt[s]?enemyArt[s].label:G.L(bossRole(role)?'halo.entity.commander':'halo.entity.scout');
 }
 function source(dex,anim,role=''){const sc=skin(dex,role),a=sc.startsWith('npc-')?(role==='npc:lost'&&anim==='Walk'?'Walk':'Idle'):['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'].includes(anim)?anim:'Idle';return 'assets/halo/sprites/'+sc+'/'+a+'.png';}
 function portrait(dex,role='armor'){return 'assets/halo/sprites/'+skin(dex,role)+'/portrait.png';}
 return {skin,label,isStarter,source,portrait,enemyFamily,enemyVisualRole,enemyArt,spec,bossRole,visualScale};
})();
