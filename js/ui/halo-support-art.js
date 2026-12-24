/* Original generated friendly support equipment imagery; presentation only. */
G.HaloSupportArt=(()=>{
  const names=['intel','credits','credit-cache','optics','speed','enhancement','quartermaster-badge','odst-badge','arbiter-badge'];
  const path=n=>'assets/halo/support/'+n+'.png?v=support-01',images={};
  const ready=Promise.all(names.map(n=>new Promise(resolve=>{const im=images[n]=new Image();im.onload=()=>resolve(true);im.onerror=()=>resolve(false);im.src=path(n);}))).then(v=>v.every(Boolean));
  const image=n=>images[n]?.complete&&images[n].naturalWidth?images[n]:null;
  const html=(n,size=32,cls='')=>names.includes(n)?'<img class="pix halo-support-ic '+cls+'" src="'+path(n)+'" width="'+size+'" height="'+size+'" draggable="false" alt="">':'';
  const reward={star:'intel',heart:'enhancement',fist:'optics',clock:'speed'};
  const rewardIcon=(id,size)=>html(reward[id],size);
  const pickup=kind=>image(kind==='coin'?'credits':kind==='xp'||kind==='xpBig'?'intel':null);
  const draw=(ctx,n,x,y,size)=>{const im=image(n);if(!im)return false;const prev=ctx.imageSmoothingEnabled;ctx.imageSmoothingEnabled=false;ctx.drawImage(im,Math.round(x),Math.round(y),size,size);ctx.imageSmoothingEnabled=prev;return true;};
  // Run-credit icon across HUD, choice screens, stores, inventory, and pickup pop FX.
  const oldHTML=G.Icons.html,oldDraw=G.Icons.draw;
  G.Icons.html=function(id,size=20,cls=''){return id==='coin'?html('credits',size,cls):oldHTML.apply(this,arguments);};
  G.Icons.draw=function(ctx,id,x,y,size){if(id==='coin'&&draw(ctx,'credits',x,y,size))return;return oldDraw.apply(this,arguments);};
  const oldObj=G.ItemIcons.object,oldUi=G.ItemIcons.ui,oldUiHtml=G.ItemIcons.uiHtml;
  const aliases={'support-credit-cache':'credit-cache','support-quartermaster-badge':'quartermaster-badge','support-odst-badge':'odst-badge','support-arbiter-badge':'arbiter-badge','support-intel':'intel','gold-chest':'credit-cache','goldrock':'credit-cache','goldrock-broken':'credit-cache'};
  G.ItemIcons.object=function(id){return aliases[id]?image(aliases[id]):oldObj.apply(this,arguments);};
  G.ItemIcons.ui=function(id){return id==='gold'?image('credits'):oldUi.apply(this,arguments);};
  G.ItemIcons.uiHtml=function(id,size=16,cls=''){return id==='gold'?html('credits',size,'ui-ic '+cls):oldUiHtml.apply(this,arguments);};
  // Keep native animation scheduling and original anchors; only change the pickup burst picture.
  const oldSheet=G.FXSheets.draw;
  G.FXSheets.draw=function(ctx,name,frame,x,y,o={}){
    const family=name==='popcoin'?'credits':name==='popxp'?'intel':null,im=family&&image(family),d=G.VFX_SHEETS[name];
    if(!im||!d)return oldSheet.apply(this,arguments);
    if(o.back&&!d.back)return true;
    if(!G.FXSheets.get(name))return false;
    const u=Math.max(0,Math.min(1,frame/Math.max(1,d.n-1))),scale=o.scale||G.Sprites.PX;
    const w=Math.min(d.w,d.h)*scale*(.3+.35*u);ctx.save();ctx.globalAlpha*=(o.alpha??1)*Math.min(1,(1-u)*3);draw(ctx,family,x+(d.w/2-d.ox)*scale-w/2,y+(d.h/2-d.oy)*scale-w/2,w);ctx.restore();return true;
  };
  return Object.freeze({ready,html,rewardIcon,image,pickup,aliases:Object.freeze(aliases)});
})();
