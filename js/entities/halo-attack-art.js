/* Original Halo fan-project attack sprites. Presentation adapter only.
   The engine's IDs, cast data, geometry, collision and clocks stay authoritative.
   All generated art is tiny RGBA PNGs; native warning/range geometry remains visible. */
G.HaloAttackArt = (() => {
  const V=G.VFX, PX=G.Sprites.PX||2, base={draw:V.draw,sprite:V.sprite,forMove:V.forMove,forType:V.forType,isDir:V.isDir,spins:V.spins,frames:V.frames};
  const FAMILIES={
    tracer:[19,5,1,0,['#593c08','#a86c18','#e8aa38','#ffdb77','#fff8dd']],
    plasma:[17,8,1,0,['#0b4432','#197552','#40d986','#86ffd2','#f0fff8']],
    needler:[18,3,1,0,['#5d0b43','#9b206c','#e849ad','#ff94d9','#fff1fa']],
    'pulse-carbine':[5,3,1,0,['#123864','#246fc0','#50bcff','#9ce8ff','#f7ffff']],
    shock:[18,8,1,0,['#123864','#246fc0','#50bcff','#9ce8ff','#f7ffff']],
    grenade:[12,13,0,1,['#2c3228','#5b6743','#a1a76a','#e3b45a','#fff1b4']],
    'plasma-grenade':[13,13,0,1,['#101b42','#17477c','#25a0dd','#66e7ff','#eaffff']],
    'needler-burst':[17,16,0,0,['#4f104d','#84216d','#eb55cd','#ff9cea','#fff3ff']],
    rocket:[19,8,1,0,['#3a3029','#716c67','#d18d30','#ffbe60','#fff0ca']],
    sword:[24,10,1,0,['#125269','#258cb4','#67dafa','#9ff8ff','#f7ffff']],
    hammer:[17,16,0,0,['#66330a','#a75310','#ff9c36','#ffd07a','#fff9dc']],
    laser:[19,5,1,0,['#5d1208','#ab2c16','#f05e26','#ffad83','#fff7e5']],
    cryo:[18,9,1,0,['#123e60','#2d87a8','#62d5f4','#bdffff','#f5ffff']],
    toxin:[18,8,1,0,['#234410','#557b27','#a5e745','#d2ff81','#faffdc']],
    'hardlight-blade':[16,16,0,1,['#2d2222','#6c3921','#d17c22','#ffc46c','#fff1d1']],
    hardlight:[15,15,0,0,['#2e175e','#5a3699','#9776f3','#d1b5ff','#fff5ff']],
    emp:[16,16,0,0,['#105464','#24899e','#52d7df','#b6fcff','#f5ffff']],
    explosion:[17,16,0,0,['#672210','#a33d13','#fb832c','#ffcd65','#fff8cf']],
    shield:[17,17,0,0,['#20475e','#4b91b9','#83c9ee','#d1f5ff','#ffffff']],
    beacon:[15,12,0,0,['#263850','#455974','#5aa5d8','#84e5fa','#effdff']]
  };
  const WEAPONS={"plasma-rifle":[13,6,1,0,["#14384a","#187a91","#3bd1d6","#a0ffdf","#f2ffff"]],"stalker-bolt":[15,5,1,0,["#381c25","#953348","#ed5873","#ffb1a2","#fff9e7"]],"fuel-rod":[15,5,1,0,["#233d19","#468328","#82e75f","#c4ff89","#fdffca"]],"brute-grenade":[13,7,1,0,["#332722","#876042","#cc9b65","#edc29a","#ffdeb1"]],"rocket-hydra":[15,7,1,0,["#342d30","#6d7775","#9faeab","#ecc487","#fff1c2"]],"rocket-tracker":[15,7,1,0,["#2d2420","#846745","#c7b182","#ffbc52","#fff2bb"]],"spiker":[13,5,1,0,["#2e1f1a","#7d4d2b","#ce8c4c","#ffc783","#fff1d3"]],"skewer":[14,5,1,0,["#362924","#806950","#b5a389","#e4cdb2","#fff5dc"]],"plasma-flame":[14,7,1,0,["#632715","#b04219","#ef6925","#ffb74d","#fff4a0"]],"ravager-bolt":[14,7,1,0,["#431a23","#ac2435","#fb5545","#ff9e5c","#fff4d6"]],"cindershot":[13,9,0,1,["#4c2918","#aa641e","#ef9c31","#ffe17a","#fffce1"]],"heatwave":[10,9,1,0,["#462660","#8b49ac","#d894ec","#fbb4ff","#fff4fe"]],"boltshot":[10,7,1,0,["#4a2819","#b45f18","#f09e29","#ffd777","#fff6dc"]],"beam-rifle":[20,5,1,0,["#321d6b","#6841ab","#a682d8","#e4bcff","#fcf6ff"]],"sentinel-beam":[20,7,1,0,["#633019","#b76821","#eca63a","#ffeb90","#ffffed"]],"focus-beam":[20,7,1,0,["#3a245a","#744bb0","#b78efa","#decbff","#fffaff"]],"binary-beam":[20,9,1,0,["#661b17","#b63b1b","#ed712c","#ffd776","#fff5d9"]],"railgun-shot":[18,5,1,0,["#37271c","#9b5c1c","#ec9933","#ffd476","#fff5db"]],"energy-sword":[16,9,1,0,["#1b5572","#3da5cb","#87dfff","#c8faff","#ffffff"]],"gravity-hammer":[16,9,0,0,["#283043","#596a87","#92b8dc","#ccedff","#fffaff"]],"cryo-bomb":[13,9,0,1,["#19445b","#347e9c","#72cfe2","#c2f9ff","#f9ffff"]],"infusion-charge":[11,9,0,1,["#39274c","#7c3f81","#d66db3","#c6fac0","#f9ffda"]],"forerunner-disc":[12,9,0,1,["#552d17","#a55a20","#f9a239","#ffdd85","#fffadd"]],"dynamo-grenade":[9,9,0,1,["#233344","#456b93","#7bd8ff","#b5f9ff","#f8ffff"]],"shroud-charge":[12,8,0,1,["#30254b","#675782","#a894c0","#d6c4ee","#faf5ff"]],"bloodblade":[16,9,1,0,["#4a1746","#a42d75","#f04c84","#ffb1b8","#fff2e8"]],"infected-blade":[16,9,1,0,["#344128","#668823","#a6d837","#dff179","#ffffe5"]],"calcine-arc":[15,5,1,0,["#341f45","#783b85","#db72d8","#ffb8f2","#fff6f4"]],"purging-arc":[15,5,1,0,["#173c67","#326caf","#72d9ff","#fff3a1","#ffffff"]],"bulldog-pellet":[9,3,1,0,["#422c16","#a36925","#e29a42","#ffca66","#fff0b9"]],"hammer-rush":[16,9,0,0,["#394469","#667bad","#a1c6ff","#e3f0ff","#ffffff"]],"hammer-diminisher":[16,9,0,0,["#532c2e","#a64b40","#f17b49","#ffb681","#fff6d9"]]};
  Object.assign(FAMILIES,WEAPONS);
  const prefixes='halo-attack-', PALETTE='halo_attack_';
  const images={},ready=Promise.all(Object.keys(FAMILIES).map(name=>new Promise(resolve=>{
    const img=images[name]=new Image();img.onload=()=>resolve(name);img.onerror=()=>resolve(null);
    // Reuse the exact arsenal selection art, not the generic hardlight orb.
    img.src=WEAPONS[name]?'assets/halo/attacks/weapon/'+name+'.png?v=identity-01':name==='hardlight-blade'?'assets/halo/arsenal/icons/psycho-cut.png':'assets/halo/attacks/'+(name==='pulse-carbine'?'shock':name)+'.png?v=attack-03';
  }))).then(results=>results.every(Boolean));
  const loaded=name=>images[name]?.complete&&images[name].naturalWidth>0;
  const TYPES={normal:'tracer',fire:'plasma',water:'tracer',grass:'tracer',electric:'shock',psychic:'hardlight',poison:'toxin',ground:'grenade',flying:'rocket',bug:'needler',rock:'rocket',ice:'cryo',fighting:'hammer',ghost:'hardlight',dragon:'plasma',fairy:'shield',steel:'tracer',dark:'hardlight',aura:'hardlight'};
  const HOSTILE={...TYPES,normal:'plasma',water:'plasma',grass:'plasma',bug:'needler',fairy:'needler',steel:'plasma'};
  const overrides={};
  function group(name, ids){for(const id of ids.split(' '))overrides[id]=name;}
  group('tracer','water-gun razor-leaf bubble-beam quick-attack aerial-ace flame-charge');
  group('plasma','ember flamethrower fire-spin heat-wave flame-wheel dragon-rage dragon-breath');
  group('needler','bubble');
  group('shock','thunder-shock thunderbolt thunder-wave electroweb');
  group('grenade','seed-bomb sand-tomb rock-tomb rollout');
  group('plasma-grenade','mud-shot');
  group('rocket','rock-throw rock-slide leaf-storm');
  group('sword','vine-whip karate-chop bonemerang psycho-cut dragon-claw air-slash u-turn night-slash wing-attack metal-claw');
  group('hammer','tackle body-slam meteor-mash dynamic-punch rapid-spin rolling-kick outrage play-rough bug-bite bite knock-off circle-throw');
  group('laser','hyper-beam solar-beam flash-cannon hydro-pump psybeam signal-beam');
  group('cryo','ice-shard ice-beam powder-snow freeze-dry hail avalanche');
  group('toxin','sludge poison-sting acid-spray toxic venoshock');
  group('hardlight','confusion psychic aura-sphere shadow-ball dark-pulse night-shade hex energy-ball electro-ball extrasensory mist-ball power-gem shadow-sneak sucker-punch phantom-force mirror-shot ancient-power');
  group('emp','discharge hyper-voice bug-buzz magnitude whirlwind vacuum-wave ominous-wind disarming-voice gust whirlpool bulldoze');
  group('shield','swords-dance agility harden aqua-ring dragon-dance giga-drain fairy-wind dazzling-gleam draining-kiss metal-burst charm tailwind');
  group('beacon','will-o-wisp substitute string-shot spikes toxic-spikes attack-order');
  group('cryo','ice-shard freeze-dry powder-snow');
  group('hardlight','gyro-ball scale-shot lick');
  // Match the reviewed UNSC/Covenant/Banished/Forerunner arsenal presentation.
  // Gameplay kinds and stable move IDs remain authoritative.
  group('tracer','water-gun bubble-beam flash-cannon knock-off');
  group('plasma','ember hydro-pump shadow-ball dragon-breath mirror-shot will-o-wisp');
  group('pulse-carbine','confusion');
  group('needler','bubble shadow-sneak');
  group('shock','thunder-shock thunderbolt thunder-wave electro-ball electroweb');
  group('rocket','rock-throw rock-slide seed-bomb air-slash sucker-punch meteor-mash');
  group('grenade','rock-tomb spikes rollout');
  group('plasma-grenade','mud-shot');
  group('laser','hyper-beam psybeam solar-beam dragon-rage');
  group('hardlight','razor-leaf energy-ball power-gem signal-beam gyro-ball bonemerang');
  group('hardlight-blade','psycho-cut');
  group('hammer','tackle quick-attack aerial-ace body-slam rapid-spin flame-charge wing-attack dynamic-punch whirlwind rolling-kick outrage play-rough metal-claw bite');
  group('sword','vine-whip karate-chop dragon-claw night-slash u-turn');
  group('toxin','sludge poison-sting toxic-spikes toxic acid-spray venoshock');
  group('beacon','leaf-storm gust ancient-power substitute attack-order');
  group('cryo','ice-shard ice-beam powder-snow freeze-dry hail avalanche');
  group('emp','discharge hyper-voice psychic extrasensory magnitude sand-tomb whirlpool vacuum-wave ominous-wind dark-pulse night-shade disarming-voice');
  group('shield','swords-dance agility harden aqua-ring dragon-dance fairy-wind dazzling-gleam draining-kiss metal-burst');
  // Player-only presentation identity. Preserve old haloFamily for native
  // hit/field behavior. Explicit signature attacks retain their existing
  // distinct render modules rather than inheriting a base weapon projectile.
  const weaponProfile = Object.freeze({
    "ember":"plasma-rifle", "hydro-pump":"beam-rifle", "shadow-ball":"stalker-bolt",
    "dragon-breath":"fuel-rod", "rock-throw":"brute-grenade",
    "aura-sphere":"rocket-hydra", "air-slash":"rocket-hydra", "seed-bomb":"rocket-hydra",
    "sucker-punch":"rocket-tracker", "meteor-mash":"rocket-tracker",
    "poison-sting":"spiker", "knock-off":"skewer", "flamethrower":"plasma-flame",
    "mirror-shot":"ravager-bolt", "power-gem":"cindershot", "signal-beam":"heatwave",
    "energy-ball":"boltshot", "psybeam":"sentinel-beam", "dragon-rage":"focus-beam",
    "solar-beam":"binary-beam", "flash-cannon":"railgun-shot",
    "vine-whip":"energy-sword", "dragon-claw":"energy-sword", "play-rough":"bloodblade", "night-slash":"infected-blade",
    "body-slam":"gravity-hammer", "rolling-kick":"hammer-rush", "outrage":"hammer-diminisher",
    "hex":"calcine-arc", "electroweb":"purging-arc", "bubble-beam":"bulldog-pellet",
    "ice-shard":"cryo-bomb", "freeze-dry":"cryo-bomb", "hail":"cryo-bomb",
    "sludge":"infusion-charge", "acid-spray":"infusion-charge", "toxic-spikes":"infusion-charge",
    "razor-leaf":"forerunner-disc", "gyro-ball":"forerunner-disc",
    "thunder-wave":"dynamo-grenade", "mist-ball":"shroud-charge"
  });
  const OLD={fire:'plasma',drop:'tracer',bubble:'needler',leaf:'tracer',bolt:'shock',shard:'cryo',rock:'grenade',blob:'toxin',needle:'needler',star:'hardlight',streak:'tracer',wind:'emp',web:'beacon',ring:'emp',crescent:'sword',note:'emp',impact:'explosion',claw:'sword',jaws:'hammer',arrow:'shield',ball:'hardlight',shadow:'hardlight',heart:'shield',pulseMote:'hardlight'};
  const PACK={'fx-venoshock-burst.png':'toxin','fx-metal-burst-shards.png':'tracer','fx-avalanche-block.png':'cryo','fx-phantom-force-rift.png':'hardlight','fx-tailwind-gust.png':'emp','fx-electroweb-node.png':'beacon','fx-electroweb-thread.png':'shock','fx-knock-off-claw.png':'skewer','fx-attack-order-bug.png':'beacon','fx-rollout-boulder.png':'grenade','fx-circle-throw-trail.png':'tracer','fx-circle-throw-dust.png':'explosion','fx-charm-heart.png':'shield','fx-scale-shot-scale.png':'cryo'};
  for(const [name,[w,h,dir,spin,pal]] of Object.entries(FAMILIES)){
    V.PAL[PALETTE+name]=pal; V.SHAPES[prefixes+name]={w,h,dir:!!dir,spin:!!spin,gen(){}};
  }
  const family=m=>m?.id==='confusion'&&m.megaSignature?'plasma':overrides[m?.id]||({mine:'beacon',turret:'beacon',buff:'shield',meteor:'rocket',dash:'tracer',melee:'sword',charge:'laser',beam:'laser',chain:'shock',aura:'emp',vortex:'emp',stun:'emp',detonate:'explosion',counter:'shield',wall:'cryo',blink:'hardlight',zone:'emp',link:'shock',execute:'sword',swarm:'beacon',snowball:'grenade',throw:'hammer',charm:'shield',scale:'cryo'}[m?.kind])||TYPES[m?.type]||'plasma';
  const nameOf=shape=>shape?.startsWith(prefixes)?shape.slice(prefixes.length):null;
  const palName=pal=>pal?.startsWith(PALETTE)?pal.slice(PALETTE.length):null;
  function resolve(shape,pal){
    return nameOf(shape)||PACK[shape]||(shape==='impact'?'explosion':shape==='leaf'&&palName(pal)==='sword'?'sword':shape==='shard'&&palName(pal)?palName(pal):OLD[shape])||palName(pal)||TYPES[pal]||'hardlight';
  }
  const canvas=(name)=>loaded(name)?images[name]:null;
  function paint(ctx,name,x,y,o={}){
    const im=canvas(name);if(!im)return false;
    const [w,h]=FAMILIES[name],k=PX*(o.scale||1),angle=o.angle||0;
    ctx.save();ctx.imageSmoothingEnabled=false;
    if(o.alpha!=null)ctx.globalAlpha*=Math.max(0,Math.min(1,o.alpha));
    ctx.translate(Math.round(x),Math.round(y));
    if(angle)ctx.rotate(name==='hardlight-blade'?angle:Math.round(angle/(Math.PI/8))*Math.PI/8);
    // Subtle pulse on generated energy art, without new gameplay frames or changing hit geometry.
    const f=(o.frame||0)%4, pulse=['plasma','hardlight','emp','shield','shock','cryo'].includes(name)?(f===1?1.08:f===3?.95:1):1;
    ctx.drawImage(im,-w*k*pulse/2,-h*k*pulse/2,w*k*pulse,h*k*pulse);ctx.restore();return true;
  }
  function draw(ctx,shape,pal,x,y,o={}) {
    const name=resolve(shape,pal);
    if(!paint(ctx,name,x,y,o)){
      // The original boot-time effect is the only fallback. Explicit new names
      // have a matching legacy shape so network failures never yield blank cues.
      const fallback={tracer:'streak',plasma:'fire',needler:'needle',shock:'bolt','pulse-carbine':'bolt',grenade:'rock',rocket:'streak',sword:'crescent',hammer:'impact',laser:'streak',cryo:'shard',toxin:'blob',hardlight:'ball','hardlight-blade':'crescent',emp:'ring',explosion:'impact',shield:'ring',beacon:'ball'};
      base.draw(ctx,nameOf(shape)?(fallback[name]||(WEAPONS[name]?.[2]?'streak':'ball')):shape,palName(pal)?'normal':pal,x,y,o);
    }
  }
  V.draw=draw;
  // The legacy sprite API returns a canvas. Supply the same type using generated pixels.
  const sprites=new Map();
  V.sprite=function(shape,pal,f){
    const n=resolve(shape,pal);if(!loaded(n))return base.sprite(shape,pal,f);
    if(!sprites.has(n)){const c=document.createElement('canvas'),im=images[n];c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);sprites.set(n,c);}
    return sprites.get(n);
  };
  V.forMove=function(m){
    const v=base.forMove(m),n=family(m),art=!m?.megaSignature&&weaponProfile[m?.id]||n,key=prefixes+art;
    // Keep all flags from the native selector (bolt, pulse, rise, inward, etc.).
    // Melee's accent choice remains native, only its paint/texture changes.
    return {...v,pal:PALETTE+art,proj:key,trail:n==='pulse-carbine'?null:({tracer:'spark',plasma:'spark',needler:'needle-spark',cryo:'spark',rocket:'ember',toxin:'wisp',shock:'spark',hardlight:'wisp','hardlight-blade':'wisp'}[n]||v.trail),
      ...(v.aura?{aura:prefixes+n}:{}),...(v.buff?{buff:prefixes+'shield'}:{}),
      ...(v.beam?{beam:v.beam==='lightning'?'lightning':key}:{}),haloFamily:n,weaponArt:art};
  };
  V.forType=function(type){const v=base.forType(type),n=HOSTILE[type]||'plasma';return {...v,pal:PALETTE+n,proj:prefixes+n,haloFamily:n};};
  V.isDir=function(shape){const n=nameOf(shape)||PACK[shape];return n?!!FAMILIES[n][2]:base.isDir(shape);};
  V.spins=function(shape){const n=nameOf(shape)||PACK[shape];return n?!!FAMILIES[n][3]:base.spins(shape);};
  V.frames=function(shape){const n=nameOf(shape);return n?4:base.frames(shape);};
  function beam(ctx,b,alpha,fade){
    const n=palName(b.pal)||'laser',im=canvas(WEAPONS[n]?n:n==='shock'?'shock':n==='cryo'?'cryo':n==='plasma'?'plasma':n==='hardlight'?'hardlight':n==='tracer'?'tracer':'laser');
    if(!im)return false;
    ctx.save();ctx.imageSmoothingEnabled=false;ctx.globalAlpha*=alpha;ctx.translate(Math.round(b.x),Math.round(b.y));ctx.rotate(Math.round(b.angle/(Math.PI/16))*Math.PI/16);
    // Preserve the cast length and width. Stretch the generated beam core
    // along the exact original damaging path (the warning line stays native).
    const h=Math.max(3,b.width*(.64+.25*fade));ctx.drawImage(im,0,-h/2,b.len,h);ctx.restore();return true;
  }
  function slash(ctx,s,alpha,fade){
    const identity=palName(s.pal),n=WEAPONS[identity]?identity:identity==='hammer'?'hammer':'sword',r=s.radius*(.72+.28*(1-fade));
    return paint(ctx,n,s.x+Math.cos(s.angle)*r*.76,s.y+Math.sin(s.angle)*r*.76,{angle:s.angle,alpha:alpha*.85,scale:Math.min(2.5,Math.max(.8,s.radius/30)),frame:Math.floor(s.t*16)});
  }
  function ring(ctx,r,alpha,rad){
    if(!loaded('emp')||rad<8)return false;ctx.save();ctx.imageSmoothingEnabled=false;ctx.globalAlpha*=alpha*.38;
    ctx.drawImage(images.emp,r.x-rad,r.y-rad*.9,rad*2,rad*1.8);ctx.restore();return true;
  }
  // Native baked attack hit/arrival/detonation sheet contract is preserved:
  // same anchor, frame count, fps, quality caps, reduced-motion restrictions.
  const sheets={crit:'hammer',strong:'explosion',zap:'shock',darkburst:'hardlight','s3-hit-fire':'plasma','s3-hit-water':'tracer','s3-hit-grass':'needler','s3-boss-slam':'hammer','s3-boss-firework':'explosion','s3-poof':'explosion'};
  const oldSheet=G.FXSheets.draw;
  G.FXSheets.draw=function(ctx,name,frame,x,y,o={}){
    const n=sheets[name],d=G.VFX_SHEETS[name];
    if(!n||!d||!loaded(n))return oldSheet.apply(this,arguments);
    if(o.back&&!d.back)return true;
    if(!G.FXSheets.get(name))return false;
    const progress=Math.max(0,Math.min(1,frame/Math.max(1,d.n-1))),s=o.scale||PX;
    const k=(name.startsWith('s3-hit')?.36:name==='crit'||name==='strong'?.26:.56)*Math.min(d.w,d.h)*s/FAMILIES[n][0];
    const size=k*(.64+.36*Math.min(1,progress*5));
    const ax=x+(d.w/2-d.ox)*s,ay=y+(d.h/2-d.oy)*s;
    return paint(ctx,n,ax,ay,{scale:size/PX,alpha:(o.alpha??1)*Math.min(1,(1-progress)*3),frame:frame});
  };
  const signatureTypes={6:'plasma',65:'hardlight',94:'hardlight',115:'hammer',142:'rocket',150:'hardlight',80:'shield',208:'cryo',229:'plasma',248:'hammer',227:'sword',302:'hardlight',428:'hammer',530:'hammer',319:'cryo',384:'laser',448:'hardlight',362:'cryo',719:'cryo',323:'explosion',310:'shock',701:'sword',381:'laser',380:'hardlight',282:'hardlight',359:'sword',491:'hardlight',382:'cryo',807:'shock',303:'hammer',691:'toxin',383:'hammer',475:'sword',254:'laser',334:'emp',978:'beacon',780:'emp'};
  function signature(ctx,id,frame,entry){
    const n=signatureTypes[Number(String(id).match(/\d+$/)?.[0])]||'hardlight';
    if(!loaded(n))return false;
    const u=frame/Math.max(1,entry.frames-1),scale=Math.min(entry.width,entry.height)*.84/FAMILIES[n][0]/PX;
    return paint(ctx,n,entry.width/2-entry.origin[0],entry.height/2-entry.origin[1]+24,{scale:scale*(.65+.35*Math.min(1,u*6)),alpha:Math.min(1,(1-u)*4),frame});
  }
  // Moves12 has its own named visual sprite contract. Keep its clocks and
  // anchor/scale API, use authored PNGs for the exact pack effect codes.
  const oldPack=G.Moves12Art?.draw;
  if(oldPack)G.Moves12Art.draw=function(ctx,file,x,y,o={}){
    const n=PACK[file];
    if(n&&loaded(n))return paint(ctx,n,x,y,{...o,scale:(o.scale??2)/PX});
    return oldPack.apply(this,arguments);
  };
  return Object.freeze({families:Object.freeze(Object.keys(FAMILIES)),weaponProfile,family,resolve,paint,beam,slash,ring,signature,ready,
    loaded:()=>Object.keys(FAMILIES).filter(loaded),pack:Object.freeze({...PACK}),signatureTypes:Object.freeze({...signatureTypes})});
})();
