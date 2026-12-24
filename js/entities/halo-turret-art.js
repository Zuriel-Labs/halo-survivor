/* Authored deployable turret art, separate from projectile VFX.
 * Native placement, targeting, shot origins and collision remain in Combat.
 * Pedestal is ground-anchored; only the top-down head yaws around its measured swivel.
 */
G.HaloTurretArt = (() => {
  const variants={"plasma":{"base":{"file":"plasma-base.png","dimensions":[21,16],"pivot":[10.5,3.74],"ground":[10.5,14]},"head":{"file":"plasma-head.png","dimensions":[24,17],"pivot":[10.34,8.67]}},"autosentry":{"base":{"file":"autosentry-base.png","dimensions":[21,17],"pivot":[10.5,4.76],"ground":[10.5,15]},"head":{"file":"autosentry-head.png","dimensions":[24,16],"pivot":[9.9,7.92]}},"plasma-refit":{"base":{"file":"plasma-refit-base.png","dimensions":[21,18],"pivot":[10.38,5.31],"ground":[10.5,16]},"head":{"file":"plasma-refit-head.png","dimensions":[24,18],"pivot":[10.83,8.96]}},"autosentry-refit":{"base":{"file":"autosentry-refit-base.png","dimensions":[21,18],"pivot":[10.39,5.6],"ground":[10.5,16]},"head":{"file":"autosentry-refit-head.png","dimensions":[24,18],"pivot":[10.3,8.89]}}};
  const images=new Map(), prefix='assets/halo/turrets/';
  const ready=Promise.all(Object.values(variants).flatMap(v=>[v.base,v.head]).map(part=>new Promise(resolve=>{
    const image=new Image();images.set(part.file,image);
    image.onload=()=>resolve(image.naturalWidth===part.dimensions[0]&&image.naturalHeight===part.dimensions[1]);
    image.onerror=()=>resolve(false);image.src=prefix+part.file+'?v=turrets-031';
  }))).then(results=>results.every(Boolean));
  const variant=m=>m?.id==='will-o-wisp'?'plasma'+(m.evolved?'-refit':''):
    m?.id==='substitute'?'autosentry'+(m.evolved?'-refit':''):null;
  const partReady=part=>{const image=images.get(part.file);return image?.complete&&
    image.naturalWidth===part.dimensions[0]&&image.naturalHeight===part.dimensions[1];};
  function draw(ctx,field,alpha){
    const key=variant(field.m),model=variants[key];if(!model||!partReady(model.base)||!partReady(model.head))return false;
    const base=model.base,head=model.head,k=G.Sprites.PX||2;
    const [gw,gh]=base.ground, [bx,by]=base.pivot, [hx,hy]=head.pivot;
    const x=Math.round(field.x-gw*k), y=Math.round(field.y-gh*k);
    // This is the last actual shot's heading, or the placement heading before the first shot.
    const aim=Number.isFinite(field.visualAim)?field.visualAim:(Number.isFinite(field.owner?.aim)?field.owner.aim:0);
    const recoil=2*Math.max(0,Math.min(1,(field.kick||0)/.12));
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.globalAlpha*=Math.max(0,Math.min(1,alpha));
    ctx.drawImage(images.get(base.file),x,y,base.dimensions[0]*k,base.dimensions[1]*k);
    // The head's pivot coincides with the visible base swivel; yaw matches the exact shot angle.
    ctx.translate(x+bx*k,y+by*k);ctx.rotate(aim);
    ctx.drawImage(images.get(head.file),-hx*k-recoil,-hy*k,head.dimensions[0]*k,head.dimensions[1]*k);
    ctx.restore();return true;
  }
  return Object.freeze({ready,variant,draw,variants:Object.freeze(variants)});
})();
