import assert from 'node:assert/strict';
process.env.IMPORT_FIXTURE='1';
const {browser,fixture,visible,errors}=await import('./halo-keyboard-reward-browser.mjs');
const pulse=async(p,i)=>{await p.evaluate(i=>window.__pad.buttons[i]={pressed:true,touched:true,value:1},i);await p.waitForTimeout(110);await p.evaluate(i=>window.__pad.buttons[i]={pressed:false,touched:false,value:0},i);await p.waitForTimeout(120);};
const routes=[['dex','#scr-dex','#scr-dex [data-back]'],['eggs','#scr-eggs','#egg-back'],['gacha','#scr-gacha','#scr-gacha [data-back]'],['mega','#scr-mega-menu','#mm-close'],['pc','#scr-pc','#pc-back'],['species-upgrades','#scr-species','#spu-back']];
async function one(name,vp,touch){
 const {c,page:p}=await fixture(vp,'en',touch,null,touch);
 try {
  await c.addInitScript(()=>{window.__pad={id:'Synthetic Standard Gamepad',index:0,connected:true,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{value:()=>[window.__pad]});});
  await p.goto('https://halo-keyboard-audit.invalid');await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');if(await p.locator('#first-begin').isVisible()){await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');}await visible(p,'#scr-menu');if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
  const before=await p.evaluate(()=>JSON.stringify({coins:G.DB.save.coins,armor:G.DB.save.armorUpg,receipt:G.DB.save.armoryMigration}));
  for(const [route,screen,back] of routes){
   const target=p.locator('.mg-pokemon [data-go="'+route+'"]');
   assert.equal(await target.count(),1);
   if(touch)await target.tap();else if(route==='mega'){
    await target.focus();await pulse(p,15); // actual standard pad ownership/navigation, not a click
    await target.focus();await pulse(p,0);if(!await p.locator(screen).isVisible())await pulse(p,0);
   }else{await target.focus();await p.keyboard.press('Enter');}
   await visible(p,screen);
   if(touch)await p.locator(back).first().tap();else await p.locator(back).first().click();
   await visible(p,'#scr-menu');
  }
  assert.equal(await p.evaluate(()=>JSON.stringify({coins:G.DB.save.coins,armor:G.DB.save.armorUpg,receipt:G.DB.save.armoryMigration})),before);
  console.log('PASS',name,'all six real routes and return controls, keyboard/controller/touch, no unintended purchase or migration');
 }finally{await c.close();}
}
try{await one('desktop',{width:1280,height:800},false);await one('mobile',{width:880,height:400},true);assert.deepEqual(errors,[]);}finally{await browser.close();}
