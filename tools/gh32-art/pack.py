from pathlib import Path
import sys,json,math
import numpy as np
from PIL import Image,ImageFilter
ROOT=Path(__file__).resolve().parent
N={'Idle':1,'Walk':4,'Attack':3,'Shoot':3,'Charge':3,'Hurt':2,'Faint':2}; RAW=96
# fixed source camera scale; choose conservative design-wide factor from all actual renders,
# with unchanged frame coordinates and shared center. Faint remains horizontal/shorter.
def output(name):
 rig=ROOT/'rigs'/name; out=ROOT/'output/assets/halo/sprites'/name;out.mkdir(exist_ok=True,parents=True)
 raw=np.fromfile(rig/'baked.rgba',dtype=np.uint8).reshape(-1,RAW,RAW,4); images=[Image.fromarray(a) for a in raw]
 report=[]; nonfaint=sum(v*8 for k,v in N.items() if k!='Faint')
 maxw=max(im.getbbox()[2]-im.getbbox()[0] for im in images[:nonfaint]); maxh=max(im.getbbox()[3]-im.getbbox()[1] for im in images[:nonfaint]); fac=min(.5,28/maxw,29/maxh)
 # Apply native-size crisp one-pixel silhouette outline after deterministic NN bake, preserving original model material clusters.
 def frame(im,key):
  b=im.getbbox(); crop=im.crop(b); w=max(1,round(crop.width*fac)); h=max(1,round(crop.height*fac));
  if key=='Faint' and w>28:w=28; h=max(1,round(crop.height*28/crop.width))
  sim=crop.resize((w,min(29,h)),Image.Resampling.NEAREST); ink=sim.getbbox();sim=sim.crop(ink)
  # fixed known anchor x16, y31; leave one transparent row bottom; feet base ends at row30.
  out=Image.new('RGBA',(32,32)); out.alpha_composite(sim,((32-sim.width)//2,31-sim.height));
  a=out.getchannel('A');
  expanded=a.filter(ImageFilter.MaxFilter(3)); outline=Image.new('RGBA',(32,32),(13,15,19,0));outline.putalpha(expanded)
  # Strengthen thin native exterior silhouette, avoid bottom anchor overflow or game crop changes.
  outline.alpha_composite(out);outline.paste((0,0,0,0),(0,31,32,32));
  return outline
 k=0
 for state,n in N.items():
  sh=Image.new('RGBA',(n*32,256))
  for d in range(8):
   for f in range(n):
    im=frame(images[k],state);k+=1;sh.alpha_composite(im,(f*32,d*32))
  sh.save(out/(state+'.png'),optimize=True)
 portrait=images[-1].crop(images[-1].getbbox());portrait.thumbnail((36,36),Image.Resampling.NEAREST);p=Image.new('RGBA',(40,40));p.alpha_composite(portrait,((40-portrait.width)//2,(40-portrait.height)//2));p.save(out/'portrait.png',optimize=True)
 return name,fac,maxw,maxh
if __name__=='__main__':
 for d in sorted((ROOT/'rigs').glob('v-*')):
  if (d/'baked.rgba').exists() and (len(sys.argv)<2 or d.name[2:] in sys.argv[1:]):print(output(d.name),flush=True)
