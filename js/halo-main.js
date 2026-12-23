/* Halo command deck. The original simulation, progression, HUD and run UI
   remain intact. Account and guest saves continue to use their separate keys. */
(() => {
 const $=id=>document.getElementById(id), landing=$('halo-landing');
 const screens=['title','home','armor','records','settings','systems'];let current='title',pendingArmor=null;
 const play=name=>{G.Audio.unlock();G.Audio.sfx(name);};
 const displayStats=()=>{
  const s=G.DB.save.stats, n=x=>Number.isFinite(+x)&&+x>0?Math.floor(+x):0, field=(label,value)=>'<div class="halo-stat"><b>'+value+'</b><small>'+label+'</small></div>';
  const base=[field('DEPLOYMENTS',n(s.runs)),field('BEST SURVIVAL',G.U.mmss(n(s.bestTime))),field('BEST LEVEL',n(s.bestLevel)),field('HOSTILES DOWN',n(s.totalKills))];
  $('halo-home-stats').innerHTML=base.join('');
  $('halo-record-stats').innerHTML=[...base,field('COMMANDERS DOWN',n(s.bossesTotal)),field('SUPPLIES EARNED',n(s.coinsEarned))].join('');
  const armor=G.HaloArmor.selected();$('halo-active-portrait').src='assets/pokemon/'+(armor?.sprite||'2001')+'/portrait.png';
  $('halo-active-armor').textContent=(armor?.title||'Mark VI').toUpperCase()+' · MA5 AUTOMATIC FIRE';
 };
 function renderArmory(){
  const grid=$('halo-armor-grid');grid.replaceChildren();
  for(const entry of G.HaloArmor.entries){
   const b=document.createElement('button');b.type='button';b.className='halo-armor-card';b.dataset.armor=entry.id;
   b.setAttribute('aria-pressed',String(pendingArmor===entry.id));
   const img=document.createElement('img');img.src='assets/pokemon/'+entry.sprite+'/portrait.png';img.alt=entry.title;
   const title=document.createElement('b');title.textContent=entry.title;
   const era=document.createElement('strong');era.textContent=entry.era;
   const desc=document.createElement('small');desc.textContent=entry.desc;
   b.append(img,title,era,desc);
   b.onclick=()=>{pendingArmor=entry.id;play('halo-select');for(const other of grid.querySelectorAll('button'))other.setAttribute('aria-pressed',String(other.dataset.armor===entry.id));$('halo-armor-done').disabled=false;};
   grid.append(b);
  }
  $('halo-armor-done').disabled=!pendingArmor;
 }
 function screen(id,sound=true){
  if(id==='home'&&!G.HaloArmor.selected())id='armor';
  if(!screens.includes(id))return;
  if(sound)play('halo-select');
  current=id;
  for(const name of screens)$('halo-screen-'+name).classList.toggle('hidden',name!==id);
  $('halo-nav').classList.toggle('hidden',id==='title'||!G.HaloArmor.selected());
  for(const b of $('halo-nav').querySelectorAll('button'))b.setAttribute('aria-current',b.dataset.haloNav===id?'page':'false');
  if(id==='armor'){pendingArmor=G.HaloArmor.selected()?.id||null;renderArmory();}
  if(id==='home'||id==='records')displayStats();
  if(id==='settings')renderAudio();
  $('halo-launch').disabled=!G.HaloAccount.canPlay()||!G.HaloArmor.selected();
 }
 function renderAudio(){
  for(const key of ['music','sfx']){const val=Math.round(G.Audio.settings[key]*100);$('halo-'+key).value=val;$('halo-'+key+'-value').textContent=val+'%';}
  const muted=G.Audio.settings.muted;$('halo-mute').textContent=muted?'UNMUTE AUDIO':'MUTE AUDIO';$('halo-mute').setAttribute('aria-pressed',String(muted));
 }
 const showMenu=()=>{
  if(G.Game.state!=='ui')G.Game.toUI();
  G.UI.hideAll();G.UI.chrome(false);landing.classList.remove('hidden');
  screen(G.HaloArmor.selected()?'home':'title',false);G.Audio.music('halo-command');
 };
 G.Flow.goMenu=showMenu;G.Flow.afterRun=showMenu;
 addEventListener('halo-account-restored',()=>{screen(current,false);});
 async function boot(){
  G.UI.initChrome();G.SettingsUI.init();G.Game.init();
  await G.HaloAccount.init();
  G.DB.save.partner=2001;G.DB.save.starter=2001;G.DB.grant(2001,'starter');
  G.DB.save.regions||={selected:'kanto',best:{}};G.DB.save.regions.selected='kanto';G.DB.commit();
  G.UI.hideAll();G.UI.chrome(false);G.I18n.startDom();$('boot').classList.add('hidden');
  $('halo-enter').onclick=()=>{play('halo-confirm');screen(G.HaloArmor.selected()?'home':'armor',false);};
  for(const b of landing.querySelectorAll('[data-halo-nav]'))b.onclick=()=>screen(b.dataset.haloNav);
  $('halo-armor-done').onclick=()=>{if(!pendingArmor||!G.HaloAccount.canPlay())return;G.DB.save.haloArmor=pendingArmor;G.DB.commit(true);play('halo-confirm');screen('home',false);};
  for(const key of ['music','sfx'])$( 'halo-'+key).oninput=e=>{G.Audio.setVolume(key,Number(e.target.value)/100);renderAudio();};
  $('halo-mute').onclick=()=>{G.Audio.toggleMute();renderAudio();};
  $('halo-sound-test').onclick=()=>play('halo-confirm');
  $('halo-launch').onclick=async()=>{
   if(!G.HaloAccount.canPlay()||!G.HaloArmor.selected())return;
   $('halo-launch').disabled=true;play('halo-confirm');
   await G.Sprites.preload(G.HALO_ROSTER.map(x=>x.dex),4000,false).catch(()=>{});
   landing.classList.add('hidden');
   try{G.Game.startRun(null,{training:true});}catch(e){$('halo-error').textContent=e.message;landing.classList.remove('hidden');G.Audio.music('halo-command');console.error(e);}
   $('halo-launch').disabled=!G.HaloAccount.canPlay();
  };
  $('halo-credits-button').onclick=()=>{play('halo-select');$('halo-credits').classList.toggle('hidden');};
  $('halo-credits-close').onclick=()=>{play('halo-back');$('halo-credits').classList.add('hidden');$('halo-credits-button').focus();};
  screen('title',false);G.Audio.music('halo-command');window.haloReady=true;
 }
 if(document.readyState==='loading')addEventListener('DOMContentLoaded',boot);else boot();
})();
