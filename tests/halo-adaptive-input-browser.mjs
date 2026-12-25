/* Real native guest UI + standard navigator Gamepad fixture. Browser pointer,
 * keyboard and touch events are actual trusted Playwright/CDP events. No
 * input or gameplay branch is replaced. Canvas capture logs existing text. */
import assert from 'node:assert/strict';
process.env.IMPORT_FIXTURE='1';
const {browser,fixture,boot,visible,snap,modal,key,errors}=await import('./halo-keyboard-reward-browser.mjs');
async function pulse(p,i,ms=100){await p.evaluate(i=>window.__pad.buttons[i]={pressed:true,touched:true,value:1},i);await p.waitForTimeout(ms);await p.evaluate(i=>window.__pad.buttons[i]={pressed:false,touched:false,value:0},i);await p.waitForTimeout(120);}
async function mode(p,want){await p.waitForFunction(w=>G.InputHints.mode===w&&document.body.dataset.inputGuide===w,want,{timeout:5000});}
async function layout(p){return p.evaluate(()=>{const q=document.querySelector('#pick-cards .card:not(.halo-page-hidden)');return {keyboard:getComputedStyle(q.querySelector('.key')).display,controller:getComputedStyle(q,'::after').display,text:[...document.querySelectorAll('.halo-choice-pages button')].map(b=>b.textContent),index:document.querySelector('.halo-choice-page-count').textContent}});}
async function screenshot(p,n){await p.waitForTimeout(280);await snap(p,n);}
async function one(label,viewport,v2){
 const {c,page:p}=await fixture(viewport,'en',v2,null,true);
 try{
  await c.addInitScript(()=>{window.__pad={id:'Xbox Wireless Controller (simulated)',index:0,connected:true,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__pad.connected?[window.__pad]:[]});const old=CanvasRenderingContext2D.prototype.fillText;window.__guidePaint=[];CanvasRenderingContext2D.prototype.fillText=function(text,...rest){if(this.canvas.id==='game'){window.__guidePaint.push(String(text));if(window.__guidePaint.length>3000)window.__guidePaint.splice(0,1000);}return old.call(this,text,...rest);};});
  await boot(p,v2);await mode(p,'keyboard');assert.equal(await p.evaluate(()=>G.Gamepad.owner),null,'idle connected pad must not select controller guide');
  await p.evaluate(()=>{window.__pad.axes[0]=.12;window.__pad.axes[1]=-.08;});await p.waitForTimeout(350);await mode(p,'keyboard');
  await p.keyboard.down('d');await p.waitForTimeout(150);await p.keyboard.up('d');await mode(p,'keyboard');
  const shape=await p.evaluate(()=>({touch:G.Touch.active,slots:G.HUD.slotsGeom(),dash:G.HUD.dashGeom()}));
  await p.evaluate(()=>{window.__guidePaint=[];window.__pad.axes[0]=.85;window.__pad.axes[1]=0;});await mode(p,'controller');await p.waitForTimeout(150);
  assert.ok(await p.evaluate(()=>window.__guidePaint.includes(G.Gamepad.labelFor('dash'))&&window.__guidePaint.includes(G.Gamepad.labelFor('map'))&&window.__guidePaint.includes(G.Gamepad.labelFor('toggle1'))));
  await screenshot(p,label+'-field-controller');
  // Keyboard wins over a held joystick; that same held axis is not fresh.
  await key(p,'d');await mode(p,'keyboard');await p.waitForTimeout(400);await mode(p,'keyboard');
  await p.evaluate(()=>window.__pad.axes[0]=0);await p.waitForTimeout(150);
  await p.evaluate(()=>window.__guidePaint=[]);await p.waitForTimeout(160);assert.ok(await p.evaluate(()=>window.__guidePaint.includes('SPACE')&&window.__guidePaint.includes('F')&&window.__guidePaint.includes('1')));
  await screenshot(p,label+'-field-keyboard');
  // Genuine touch through the browser touch input path; geometry remains
  // touch-shaped irrespective of later guide changes.
  const canvas=p.locator('#game');await canvas.tap({position:{x:50,y:viewport.height/2}});await mode(p,'touch');await p.waitForTimeout(850);
  assert.equal(await p.evaluate(()=>G.Touch.active),shape.touch);assert.deepEqual(await p.evaluate(()=>G.HUD.dashGeom()),shape.dash);
  await screenshot(p,label+'-field-touch');
  // Native 15-item replicator, same page across input switches.
  const ids=await p.evaluate(()=>{const pl=G.Game.player;const all=Object.keys(G.Items.BY).filter(id=>G.Items.BY[id].max>1).slice(0,15);pl.items={};for(const id of all)pl.items[id]=1;for(const n of G.MapObj.list)n.used=true;G.MapObj.debugPlace('ditto',10,0);G.MapObj.update(0,pl,G.Game.st.time);return all;});
  await key(p,'e');await visible(p,'#scr-pick');await mode(p,'keyboard');await key(p,'e');await p.waitForFunction(()=>document.querySelector('.halo-choice-page-count')?.textContent==='2 / 4');
  let a=await layout(p);assert.notEqual(a.keyboard,'none');assert.equal(a.controller,'none');assert.deepEqual(a.text,['← Q','→ E']);await screenshot(p,label+'-page-keyboard');
  await pulse(p,6);await mode(p,'controller');await p.waitForFunction(()=>document.querySelector('.halo-choice-page-count')?.textContent==='3 / 4');
  a=await layout(p);assert.equal(a.keyboard,'none');assert.notEqual(a.controller,'none');assert.deepEqual(a.text,['← LB','→ LT']);await screenshot(p,label+'-page-controller');
  await p.locator('.halo-choice-pages button').last().tap();await mode(p,'touch');await p.waitForFunction(()=>document.querySelector('.halo-choice-page-count')?.textContent==='4 / 4');a=await layout(p);assert.equal(a.keyboard,'none');assert.equal(a.controller,'none');assert.deepEqual(a.text,['←','→']);await screenshot(p,label+'-page-touch');
  // Physical mouse pointer reclaims last input; no choice selection from switching mode.
  await p.waitForTimeout(900);await p.locator('#pick-title').click();await mode(p,'keyboard');assert.equal((await layout(p)).index,'4 / 4');await key(p,'q');await p.waitForFunction(()=>document.querySelector('.halo-choice-page-count')?.textContent==='3 / 4');
  // Disconnect falls back to last non-controller mode; quiet reconnect stays there.
  await pulse(p,6);await mode(p,'controller');await p.evaluate(()=>{window.__pad.connected=false;});await mode(p,'keyboard');await p.evaluate(()=>{window.__pad.connected=true;window.__pad.axes[0]=.12;const e=new Event('gamepadconnected');Object.defineProperty(e,'gamepad',{value:window.__pad});dispatchEvent(e);});await p.waitForTimeout(500);await mode(p,'keyboard');await p.evaluate(()=>window.__pad.axes[0]=0);
  await key(p,'3');await p.waitForFunction(()=>G.Game.state==='playing');assert.deepEqual(await p.evaluate(ids=>ids.map(id=>G.Game.player.stacks(id)),ids),ids.map((_,i)=>i===14?2:1));
  // Non-paginated reward keeps original D-pad focus + A semantics, not a direct pick.
  await modal(p,'cache');await waitGuide(p,'keyboard');
  await pulse(p,13);await mode(p,'controller'); // claiming press may be consumed as native owner behavior
  await p.waitForFunction(()=>!!document.querySelector('#scr-pick .halo-input-choice-guide'));
  assert.match(await p.locator('#scr-pick .halo-input-choice-guide').innerText(),/D-pad.*A.*B/);
  assert.equal(await p.locator('#pick-cards>.card>.key:visible').count(),0);await screenshot(p,label+'-short-controller');
  await p.locator('#pick-title').tap();await mode(p,'touch');assert.ok(await p.locator('#scr-pick').isVisible());await key(p,'1');await p.waitForFunction(()=>G.Game.state==='playing');
  // Open actual map and pause; dynamic DOM copy must track the mode without adding controls.
  await key(p,'f');await visible(p,'#scr-map');assert.match(await p.locator('.map-hint').innerText(),/F\/M/);
  await pulse(p,13);await mode(p,'controller');assert.match(await p.locator('.map-hint').innerText(),/Y or B/);
  await p.locator('#map-title').tap();await mode(p,'touch');assert.match(await p.locator('.map-hint').innerText(),/Tap Close/);await p.locator('#map-close').tap();await p.waitForFunction(()=>!G.HudMap.open);
  await key(p,'Escape');await visible(p,'#scr-pause');assert.match(await p.locator('[data-halo-guide-text=run]').innerText(),/WASD/);
  await pulse(p,13);await mode(p,'controller');assert.match(await p.locator('[data-halo-guide-text=run]').innerText(),/Left stick.*A.*X.*Y/);
  const save=await p.evaluate(()=>JSON.stringify(G.DB.save));
  await p.locator('#scr-pause h2').first().tap();await mode(p,'touch');assert.match(await p.locator('[data-halo-guide-text=run]').innerText(),/Drag on the left/);
  await key(p,'Tab');await mode(p,'keyboard');assert.equal(await p.evaluate(()=>JSON.stringify(G.DB.save)),save);
  assert.deepEqual(await p.evaluate(()=>G.Gamepad.config.bindings),await p.evaluate(()=>G.Gamepad.DEFAULTS));
  console.log('PASS',label,'intentional field and modal modes; held stick/drift/connect/no duplicate action; actual native page Q/E/LB/LT/touch, canvas labels, mode-specific short reward, map/pause guidance and unchanged save/bindings');
 }finally{await c.close();}
}
const waitGuide=mode;
try{for(const [label,vp,v2] of [['desktop-hybrid',{width:1280,height:800},false],['mobile-landscape',{width:844,height:390},true]])await one(label,vp,v2);assert.deepEqual(errors,[]);}finally{await browser.close();}
