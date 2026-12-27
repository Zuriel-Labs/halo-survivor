import assert from 'node:assert/strict';
process.env.IMPORT_FIXTURE='1';
const {browser,fixture,boot,visible,snap,errors}=await import('./halo-keyboard-reward-browser.mjs');
const locales=['en','es','pt-BR','fr','de','it','tr','vi','ru','zh','zh-Hant','ja'];
const cases=[['desktop',{width:1280,height:800},false,false],['tablet-landscape',{width:1180,height:820},true,true],['tablet-portrait',{width:820,height:1180},true,true],['mobile',{width:880,height:400},true,true]];
try{
 for(const [name,viewport,v2,touch] of cases){
  const {c,page:p}=await fixture(viewport,'en',v2,null,touch);
  try{
   // Real first-time login, preserve sign-in/guest and remove only redundant normal-state copy.
   await p.goto('https://halo-keyboard-audit.invalid');await p.waitForFunction(()=>window.haloReady,{},{timeout:40000});
   if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');await visible(p,'#scr-login');
   assert.equal(await p.locator('#btn-gsi').isVisible(),true);assert.equal(await p.locator('#btn-guest').isVisible(),true);
   assert.equal(await p.locator('#login-cloud-note').isVisible(),false);assert.equal(await p.locator('#login-mode').isVisible(),false);
   await snap(p,name+'-login');
   await p.click('#btn-guest');await visible(p,'#first-ready');
   const heading=await p.locator('.halo-activation-heading').innerText(),intro=await p.locator('.halo-activation-copy span').allTextContents();
   assert.equal(heading,'SPARTAN ACTIVATION');assert.equal(await p.locator('#first-ready h2').innerText(),'Ready to awaken?');
   assert.deepEqual(intro,['Six cryo pods stand ready.','Inspect the armor loadouts, then choose your Spartan.']);
   assert(await p.locator('.halo-activation-heading').evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>parseFloat(getComputedStyle(e.parentElement.querySelector('h2')).fontSize)));
   await snap(p,name+'-activation');
   await p.click('#first-begin');await p.locator('.first-egg').first().click();
   const pod=p.locator('.first-egg').first().locator('.halo-cryo-frame');assert.match(await pod.getAttribute('src'),/pod-2-silhouette\.png$/);await pod.evaluate(e=>e.decode());
   const bounds=await pod.boundingBox();assert(bounds.width>0&&bounds.height>0);assert(Math.abs(bounds.width/bounds.height-80/128)<.04);
   assert.equal(await p.evaluate(()=>G.DB.save.firstPartner.cracks[0]),1);await snap(p,name+'-partial-thaw');
   await p.locator('.first-egg').first().click();await p.locator('.first-egg').first().click();await p.click('#first-confirm');await visible(p,'#scr-menu');
   if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
   const meta=await p.evaluate(()=>({version:G.PUBLIC_VERSION,coins:G.L('end.dust'),kills:G.L('history.kills'),wallet:G.Gacha.voucherCount(G.DB.save.tickets)}));
   assert.equal(meta.version,'0.3.24-alpha');assert.equal(meta.coins,'Data Chips');assert.equal(meta.kills,'Kills');assert.match(await p.locator('#menu-stats').innerText(),/Kills/);assert.doesNotMatch(await p.locator('#menu-stats').innerText(),/Defeated|Defeats/);
   assert.match(await p.locator('#coins').evaluate(e=>getComputedStyle(e.previousElementSibling).backgroundImage),/data-chip/);
   assert.match(await p.locator('#tickets-pill img').getAttribute('src'),/holo-voucher/);await snap(p,name+'-deck');
  }finally{await c.close();}
  const f=await fixture(viewport,'en',v2,null,touch),q=f.page;
  try{
   await boot(q,v2);
   await q.evaluate(()=>{
    window.__draws=[];const draw=CanvasRenderingContext2D.prototype.drawImage,write=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.drawImage=function(img,...args){if(this.canvas.id==='game'&&img.src?.includes('thruster-boot'))window.__draws.push({kind:'boot',args,src:img.src});return draw.apply(this,arguments)};
    CanvasRenderingContext2D.prototype.fillText=function(s,x,y,...args){if(this.canvas.id==='game'&&/^\d+:\d\d$/.test(String(s))){const m=this.getTransform();window.__draws.push({kind:'clock',x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f,align:this.textAlign,s:String(s)})}return write.apply(this,arguments)};
   });
   await q.waitForFunction(()=>window.__draws.some(x=>x.kind==='boot')&&window.__draws.some(x=>x.kind==='clock'));
   const actual=await q.evaluate(()=>({draws:window.__draws.slice(-20),clock:G.HUD.layout().clock,dash:G.HUD.dashGeom(),canvas:[document.querySelector('#game').width,document.querySelector('#game').height]}));
   assert(actual.draws.some(d=>d.kind==='boot'));assert(actual.draws.some(d=>d.kind==='clock'&&d.align==='center'&&Math.abs(d.x-(actual.clock.x+actual.clock.w/2))<=3),JSON.stringify(actual));
   await snap(q,name+'-hud-ready');
   const dash=actual.dash;
   if(touch){const b=await q.locator('#game').boundingBox();await q.touchscreen.tap(b.x+dash.x,b.y+dash.y);}else await q.keyboard.press('Space');
   await q.waitForFunction(()=>G.Game.player.dashCd>0,{},{timeout:5000});await snap(q,name+'-hud-cooldown');
   await q.waitForFunction(()=>G.Game.player.dashCd<=0,{},{timeout:10000});console.log('PASS native UX + HUD',name,metaSafe(actual));
  }finally{await f.c.close()}
 }
 // Exact active values for every supported locale, including explicit line break and rendered noun labels.
 for(const locale of locales){const {c,page:p}=await fixture({width:1280,height:800},locale,false);
  try{await p.goto('https://halo-keyboard-audit.invalid');await p.waitForFunction(()=>window.haloReady,{},{timeout:40000});
   const result=await p.evaluate(()=>({lang:G.I18n.lang,intro:G.L('first.intro'),wallet:G.L('halo.voucher.reward',15),chips:G.L('end.dust'),kills:G.L('history.kills'),gift:G.L('gift.claim'),title:G.L('halo.release.0324.title')}));
   assert.equal(result.lang,locale);assert.equal(result.intro.split('\n').length,2);assert.match(result.wallet,/15/);
   assert(!Object.values(result).some(v=>/^(?:halo\.|history\.|first\.|gift\.|end\.)/.test(v)));assert(!/supply credits|stardust|requisition credits|purple ticket/i.test([result.wallet,result.chips,result.gift].join(' ')));
   console.log('PASS localized explicit wallet/coins/kills/activation',locale);
  }finally{await c.close()}
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
function metaSafe(x){return {clock:x.clock,dash:x.dash,canvas:x.canvas};}
