/* Visual and textual overlays on native PokéTide screens; no engine geometry. */
(()=>{
  G.U.TYPE_NAME.normal='Armor';
  const art={play:'radar',dex:'helmet',atlas:'map',pc:'backpack',upgrades:'upgrade',gacha:'capsule',eggs:'capsule',missions:'medal',settings:'settings',endless:'shield','species-upgrades':'glove',collectibles:'journal',notebook:'journal',social:'team',calendar:'calendar',clans:'shield',mega:'battery',wiki:'manual',discord:'radio',friends:'team',rank:'medal',daily:'calendar',board:'medal'};
  G.HALO_UI_ART=Object.fromEntries(Object.entries(art).map(([key,value])=>[key,'assets/halo/ui/'+value+'.png']));
  const topArt={profile:'helmet',news:'journal',settings:'settings',contact:'radio',mail:'journal'};
  const topHtml=G.ItemIcons.topHtml;
  G.ItemIcons.topHtml=function(id,size,fallback){
    const img=topArt[id];if(!img)return topHtml(id,size,fallback);
    return '<img class="pix top-ic" src="assets/halo/ui/'+img+'.png" width="'+size+'" height="'+size+'" alt="" draggable="false">';
  };
    G.Icons.rarity=function(n,size=12){const grade=Math.min(5,Math.max(1,Number(n)||1));const hue=[0,75,150,220,0][grade-1];return '<img class="pix" style="filter:hue-rotate('+hue+'deg)" src="assets/halo/ui/shield.png" width="'+size+'" height="'+size+'" alt="Armor class '+grade+'">';};
  G.CHANGELOG=[{version:'0.1-alpha',date:'2026-12-23',new:['halo.patch.new'],chg:['halo.patch.change'],fix:['halo.patch.fix']},...(G.CHANGELOG||[])];
  G.NEWS=[{id:'halo-alpha',tag:'new',date:'2026-12-23',discord:false,title:'halo.patch.title',headline:'halo.patch.title',sum:'halo.patch.new',body:['halo.patch.new','halo.patch.change','halo.patch.fix']},...(G.NEWS||[])];
  // Preserve every original region and unlock gate. Palette/name only.
  const names=['Forerunner Outpost','Installation 04','Reach','Silent Cartographer','New Mombasa','High Charity','Delta Halo','The Ark','Requiem'];
  G.Regions.ALL.forEach((r,i)=>{r.name=names[i];r.floor=['#34454b','#3a4c52','#304147'];r.dirt=['#4e5c5d','#576566','#485657'];});
  for(const biome of G.Tiles.BIOMES)Object.assign(biome,{
   floor:['#34454b','#3a4c52','#304147'],dirt:['#4e5c5d','#576566','#485657'],
   speck:'#27383c',light:'#627477',flowers:['#7f9ea1','#9bb8b7','#7fa4aa'],
   wallTop:['#57696e','#647579','#506166'],wallLight:'#87999a',wallEdge:'#202e31',
   wallFace:['#354348','#2f3b3e'],wallFaceDark:'#1b282c',
   liq:'#274e62',liqDeep:'#173547',foam:'#4d788c',shore:'#21333c',
   leaf:['#344a4d','#4d6367','#70888c','#a6babc'],trunk:['#343f43','#4a5b60'],
   rock:['#56676c','#718387','#9aa9ad'],grass:['#3b5152','#526a6b','#697f80']
  });
  G.GAME_NAME='Halo Survivor';G.PUBLIC_VERSION='0.1-alpha';
  for(const mon of G.DEX)mon.name=G.HaloVisuals.label(mon.dex);
  // Names only; the original catalog, IDs, stats, effects and ladders remain.
  const labels={'vine-whip':'Energy Sword','ember':'Plasma Rifle','water-gun':'MA5 Assault Rifle','razor-leaf':'Battle Rifle','bubble':'Needler Burst'};
  for(const [id,label] of Object.entries(labels))if(G.Moves.BY_ID[id])G.Moves.BY_ID[id].name=label;
  G.I18n.register('en',{
   'meta.description':'Unofficial, non-commercial Halo fan-game proof of concept.',
   'halo.patch.title':'Halo Survivor · Alpha operations',
   'halo.patch.new':'Original gameplay, six armor-capsule choices, and all nine map slots retained with provisional Halo visuals.',
   'halo.patch.change':'The original PokéTide menus, progress and combat flow have been re-themed for Halo.',
   'halo.patch.fix':'Original enemy mechanics are unchanged. Original art replacements, authorized audio and independent hosted services remain work in progress.',
   'type.normal':'Armor','text.c0c4258d82':'First armor','ui.8f382806f2':'Enter the field','eggs.subtitle':'Unlock equipment as you walk',
   'eggs.title':'Requisition capsules','megaMenu.title':'Enhanced armor','megaMenu.entrySub':'Forms, modules and boosts',
   'online.notebook':'Field collection','online.notebookSub':'Frames, titles and gear',
   'html.be8de9fd2a':'Survive the Covenant hordes as Master Chief · free, on PC and mobile',
   'html.23c8e09cf1':'Play locally','html.06d92aef37':'Play','html.8f382806f2':'Enter the field',
   'html.b830ade1e7':'Armory','html.7665c91c77':'Your collection','html.c03c292772':'Armory lab',
   'html.20ae41c105':'Make every run stronger','html.fd93f13b5a':'Requisition',
   'html.4c5acac78c':'9 missions · equipment and rarities','html.996d6c0434':'Missions',
   'html.89ed5412f5':'Missions, achievements and service record',
   'html.f194261c14':'Non-profit fan game · Halo © Microsoft · PokéTide by Mnilax · ',
   'ui.e72111e7be':'<b>{0}</b><small>Mission {1}</small>',
   'regions.title':'Choose a mission','regions.current':'Mission: {0}','regions.play':'Start run',
   'regions.best':'Best level: {0}','regions.help':'Choose a mission, then start a run',
   'pc.title':'Equipment storage','menu.pcSub':'Manage your collection',
   'atlas.title':'Field atlas','atlas.menuHint':'Intelligence and maps',
   'menu.speciesUpgrades':'Armor upgrades','menu.speciesUpgradesSub':'Upgrade your Spartan',
   'life.moves.open':'Weapons','menu.wiki':'Field manual','menu.wikiSub':'Game guide',
   'menu.notAvailable':'Not available yet',
   'html.b02a9ff7d2':' is an unofficial, non-commercial Halo fan project.',
   'html.7a4ad1580e':'Halo © Microsoft Corporation. Not endorsed by or affiliated with Microsoft.',
   'html.3af0ccc372':'Original PokéTide engine by Mnilax. See ',
   'contact.title':'About & credits' ,
   'run.legend':'hostile commander','run.legends':'hostile commanders',
   'first.eyebrow':'YOUR FIRST ARMOR','first.ready':'Ready to deploy?',
   'first.intro':'Six armor capsules are waiting. Inspect the loadouts, then choose one.',
   'first.begin':'Begin','first.title':'Choose your Spartan armor',
   'first.help':'Tap a capsule to unlock it. Open as many as you like, then select one suit.',
   'first.confirm':'Confirm armor','first.choose':'Choose an unlocked suit. Only your confirmed choice is equipped.',
   'first.chosen':'{0} is selected. Confirm to begin your mission.',
   'first.egg':'{0} capsule','first.crack':'Unlock {0} capsule: {1} of {2} taps',
   'first.taps':'Tap to unlock · {0}/{1}','first.select':'Select {0}','first.selectHint':'Tap to select',
   'regions.helpChain':'Choose a mission. Progress through the original unlock requirements.',
   'regions.desc.kanto':'Survive the Covenant at the Forerunner ruins.',
   'regions.soon':'Coming soon',
   'regions.desc.johto':'Reconnaissance mission','regions.desc.hoenn':'Frontier defense','regions.desc.sinnoh':'Coastal assault',
   'regions.desc.unova':'Urban operations','regions.desc.kalos':'Enemy capital','regions.desc.alola':'Ringworld patrol',
   'regions.desc.galar':'Ancient battleground','regions.desc.paldea':'Deep space expedition'
  });
})();
