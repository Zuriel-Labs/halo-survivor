/* Original V-0025 White-Hot Core sprite sheets. Baked raster only:
 * no geometric warning rings, puff projectiles, or gameplay in the renderer. */
G.HaloFlameSweepArt=(()=>{
  const durations=[1,1.09,1.18,1.27,1.36,1.4],size=160,cols=8,fps=24;
  const sheets=durations.map((duration,tier)=>{
    const count=Math.ceil((duration+.42)*fps)+1,image=new Image();
    const ready=new Promise(resolve=>{
      image.onload=()=>resolve(image.naturalWidth===cols*size&&image.naturalHeight===Math.ceil(count/cols)*size);
      image.onerror=()=>resolve(false);
      image.src='assets/halo/flamethrower/white-hot-'+tier+'.png?v=halo-0329-1';
    });
    return {image,count,ready};
  });
  const ready=Promise.all(sheets.map(s=>s.ready)).then(r=>r.every(Boolean));
  function draw(ctx,f,alpha){
    const s=sheets[f.sweep.tier];
    if(!s?.image.complete||!s.image.naturalWidth||alpha<=0)return false;
    const frame=Math.min(s.count-1,Math.max(0,Math.floor(f.t*fps)));
    // Scale the authored 160x160 sprite to the existing game reach.
    // Its pivot is always at the moving owner; facing stays from cast start.
    const scale=f.sweep.reach/62;
    ctx.save();ctx.translate(f.owner.x,f.owner.y-G.LIFT-17);
    ctx.rotate(f.aim-Math.PI/2);ctx.imageSmoothingEnabled=false;ctx.globalAlpha*=alpha;
    ctx.drawImage(s.image,frame%cols*size,Math.floor(frame/cols)*size,size,size,
      -size*scale/2,-size*scale/2,size*scale,size*scale);
    ctx.restore();return true;
  }
  return {ready,draw};
})();
