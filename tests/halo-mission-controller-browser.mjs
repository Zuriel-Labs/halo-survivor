/* Simulated standard navigator Gamepad API. The actual game poll loop,
 * GamepadUI, native choices and Input run unchanged; no physical pad assumed. */
import assert from 'node:assert/strict';
process.env.IMPORT_FIXTURE='1';
const {browser,fixture,boot,visible,snap,modal,key,errors}=await import('./halo-keyboard-reward-browser.mjs');
async function set(p,index,value){await p.evaluate(([index,value])=>{window.__pad.buttons[index]={pressed:value>0.5,touched:value>0,value};},[index,value]);}
async function axes(p,x,y){await p.evaluate(([x,y])=>{window.__pad.axes[0]=x;window.__pad.axes[1]=y},[x,y]);}
async function pulse(p,i,ms=90){await set(p,i,1);await p.waitForTimeout(ms);await set(p,i,0);await p.waitForTimeout(100);}
async function focused(p,selector){return p.evaluate(selector=>document.activeElement?.matches(selector)||!!document.querySelector(selector+'.gp-focus'),selector);}
async function select(p,i,dir=13){
 for(let n=0;n<i+1;n++)await pulse(p,dir);
 await p.waitForTimeout(360);
}
async function one(name,viewport,v2){
 const {c,page:p}=await fixture(viewport,'en',v2);
 try{
  await c.addInitScript(()=>{
   window.__pad={id:'Xbox Wireless Controller (simulated standard API)',index:0,connected:true,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))};
   Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>{window.__pad.timestamp=performance.now();return [window.__pad];}});
  });
  await boot(p,v2);
  // Native movement and owner claim; dead-zone drift is ignored.
  await axes(p,0.1,0.05);await p.waitForTimeout(150);assert.deepEqual(await p.evaluate(()=>G.Gamepad.axis()),[0,0]);
  const pos=await p.evaluate(()=>{const pl=G.Game.player,d=[[1,0],[-1,0],[0,1],[0,-1]].find(([x,y])=>G.World.isFree(pl.x+x*48,pl.y+y*48,pl.r))||[1,0];return {x:pl.x,y:pl.y,dx:d[0],dy:d[1]};});
  await axes(p,0.85*pos.dx,0.85*pos.dy);await p.waitForFunction(()=>G.Gamepad.owner?.mapping==='standard'&&Math.hypot(...G.Gamepad.axis())>.5);
  assert.equal(await p.evaluate(()=>Math.hypot(...G.Input.axis())>.5),true);
  await p.waitForFunction(p0=>{const pl=G.Game.player;return (pl.x-p0.x)*p0.dx+(pl.y-p0.y)*p0.dy>3;},pos);
  await axes(p,0,0);await p.waitForFunction(()=>Math.hypot(...G.Gamepad.axis())===0);
  // Standard Start pauses and resumes without mapping to dash/confirm.
  await pulse(p,9);await visible(p,'#scr-pause');assert.equal(await p.evaluate(()=>G.Game.state),'paused');
  await pulse(p,9);await p.waitForFunction(()=>G.Game.state==='playing');
  // Genuine level-up. A movement stick from gameplay must not auto-focus a card.
  await axes(p,.9,0);await p.evaluate(()=>G.Game.debugLevelUp());await visible(p,'#scr-levelup');
  await p.waitForTimeout(400);
  assert.deepEqual(await p.evaluate(()=>G.Gamepad.axis()),[0,0]);
  assert.equal(await p.locator('#scr-levelup .gp-focus').count(),0);
  await axes(p,0,0);await pulse(p,13);assert.ok(await focused(p,'#cards .card'));
  await pulse(p,v2?15:13);
  const index=await p.evaluate(()=>[...document.querySelectorAll('#cards>.card')].indexOf(document.activeElement));
  assert.equal(index,1,'D-pad should highlight second enabled card');
  await snap(p,name+'-controller-reward-focus');
  // Holding D-pad across the confirmation cannot move the player or select a new reward.
  await set(p,v2?14:12,1);await p.waitForTimeout(110);await p.waitForTimeout(350);
  assert.equal(await p.evaluate(()=>[...document.querySelectorAll('#cards>.card')].indexOf(document.activeElement)),0);
  await set(p,0,1);await p.waitForFunction(()=>G.Game.state==='playing');
  await p.waitForTimeout(180);assert.deepEqual(await p.evaluate(()=>G.Gamepad.axis()),[0,0]);
  await set(p,0,0);await set(p,v2?14:12,0);await p.waitForTimeout(150);
  // Mandatory cache cannot be dismissed by B or Start; D-pad then A confirms.
  await modal(p,'cache');await pulse(p,1);assert.ok(await p.locator('#scr-pick').isVisible());assert.equal(await p.evaluate(()=>window.__result),null);
  await pulse(p,9);assert.ok(await p.locator('#scr-pick').isVisible());
  await pulse(p,13);assert.ok(await focused(p,'#pick-cards .card'));
  assert.equal(await p.evaluate(()=>document.activeElement.classList.contains('card-details')),false);
  await p.waitForTimeout(360);await pulse(p,0);await p.waitForFunction(()=>G.Game.state==='playing');assert.ok(await p.evaluate(()=>!!window.__result));
  // Disabled merchant offer must not be highlighted or accidentally purchased.
  await modal(p,'merchant');await pulse(p,13);
  assert.equal(await p.evaluate(()=>[...document.querySelectorAll('#pick-cards>.card')].indexOf(document.activeElement)),1);
  await pulse(p,1);await p.waitForFunction(()=>G.Game.state==='playing');assert.equal(await p.evaluate(()=>window.__result),'leave');
  // Actual adjacent Armory Advisor interaction via standard X (not a DOM click).
  await p.evaluate(()=>{const pl=G.Game.player;for(const id of ['water-gun','bubble','ember'])if(pl.moves.length<2)pl.addMove(id);pl.coins=1000;for(const n of G.MapObj.list)n.used=true;G.MapObj.debugPlace('hypno',pl.x+10,pl.y);G.MapObj.update(0,pl,G.Game.st.time);});
  const before=await p.evaluate(()=>({coins:G.Game.player.coins,moves:G.Game.player.moves.map(m=>m.id)}));
  await pulse(p,2);await visible(p,'#scr-pick');assert.equal(await p.locator('#pick-title').innerText(),'UNSC Armory Advisor');
  await pulse(p,13);await p.waitForTimeout(360);await pulse(p,0);
  assert.equal(await p.locator('#pick-cards .card').count(),0);assert.ok(await p.locator('#pick-foot button').count()>=2);
  await pulse(p,13);assert.ok(await focused(p,'#pick-foot button'));await snap(p,name+'-controller-advisor-confirm');
  await pulse(p,1);assert.ok(await p.locator('#pick-cards .card').count()>0,'B should return to weapon list');
  await pulse(p,1);await p.waitForFunction(()=>G.Game.state==='playing');assert.deepEqual(await p.evaluate(()=>({coins:G.Game.player.coins,moves:G.Game.player.moves.map(m=>m.id)})),before);
  // Reopen the real advisor and deliberately confirm retirement with A.
  await p.evaluate(()=>{const pl=G.Game.player;G.MapObj.update(0,pl,G.Game.st.time);});
  await pulse(p,2);await visible(p,'#scr-pick');
  await pulse(p,13);await p.waitForTimeout(360);await pulse(p,0);
  assert.equal(await p.locator('#pick-cards .card').count(),0);
  await pulse(p,13);await p.waitForTimeout(360);
  assert.equal(await p.evaluate(()=>document.activeElement===document.querySelector('#pick-foot button:first-child')),true);
  await pulse(p,0);await p.waitForFunction(()=>G.Game.state==='playing');
  const after=await p.evaluate(()=>({coins:G.Game.player.coins,moves:G.Game.player.moves.map(m=>m.id),retire:G.Game.player.hypnoUses}));
  assert.equal(after.moves.length,before.moves.length-1);assert.ok(after.coins<before.coins);assert.equal(after.retire,1);
  await p.evaluate(()=>G.GamepadUI.open());await visible(p,'#gp-help');const help=await p.locator('#gp-help').innerText();assert.match(help,/D-pad: highlight/);assert.match(help,/A: confirm/);assert.match(help,/Start: pause\/resume/);
  await pulse(p,1);await p.waitForFunction(()=>!G.GamepadUI.isOpen);
  console.log('PASS simulated standard controller',name,'left stick movement/deadzone, D-pad focus, no held bleed, A confirms, B only explicit back, X interaction, Start pause/resume, disabled cards');
 }finally{await c.close();}
}
try{
 for(const [name,viewport,v2] of [['desktop-classic',{width:1280,height:800},false],['mobile-new',{width:844,height:390},true]])
  await one(name,viewport,v2);
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
