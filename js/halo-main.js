/* HALO SURVIVOR local alpha entry. Original simulation and pause/upgrade/results UI. */
(() => {
  const $=id=>document.getElementById(id);
  const landing=$('halo-landing');
  const showMenu=()=>{
    if(G.Game.state!=='ui')G.Game.toUI();
    G.UI.hideAll();G.UI.chrome(false);landing.classList.remove('hidden');
    $('halo-launch').focus();
  };
  G.Flow.goMenu=showMenu;
  G.Flow.afterRun=showMenu;
  async function boot(){
    G.UI.initChrome(); G.SettingsUI.init(); G.Game.init();
    await G.HaloAccount.init();
    G.DB.save.partner=2001;G.DB.save.starter=2001;G.DB.grant(2001,'starter');
    G.DB.save.regions ||= {selected:'kanto',best:{}}; G.DB.save.regions.selected='kanto';
    G.DB.commit();
    G.UI.hideAll();G.UI.chrome(false);
    G.I18n.startDom();
    $('boot').classList.add('hidden');
    $('halo-launch').onclick=async()=>{
      if (!G.HaloAccount.canPlay()) return;
      $('halo-launch').disabled=true;
      G.Audio.unlock();
      await G.Sprites.preload(G.HALO_ROSTER.map(x=>x.dex),4000,false).catch(()=>{});
      landing.classList.add('hidden');
      try {G.Game.startRun(null,{training:true});} catch(e){$('halo-error').textContent=e.message;landing.classList.remove('hidden');console.error(e);}
      $('halo-launch').disabled=!G.HaloAccount.canPlay();
    };
    $('halo-credits-button').onclick=()=>{ $('halo-credits').classList.toggle('hidden'); };
    $('halo-credits-close').onclick=()=>{$('halo-credits').classList.add('hidden');$('halo-credits-button').focus();};
    showMenu();
    $('halo-launch').disabled=!G.HaloAccount.canPlay();
    window.haloReady=true;
  }
  if(document.readyState==='loading')addEventListener('DOMContentLoaded',boot);else boot();
})();
