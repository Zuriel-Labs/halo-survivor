from pathlib import Path
import sys,json,math,base64,hashlib
import numpy as np
from PIL import Image
from designs import D
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'ply2d/skills/sprite-stacking/scripts'))
from articulate import VoxelVolume,export_part,write_rig_manifest,MAT_SATIN,MAT_GLASS,MAT_MATTE
from views_to_slices import compute_normals
S=2; W=L=64; H=64; C=(W-1)/2
z,y,x=np.mgrid[:H,:L,:W]; X=(x-C)/S; Y=(y-C)/S; Z=z/S

def rgb(s):return tuple(int(s[i:i+2],16) for i in [0,2,4])
def mix(a,b,t): return tuple(round((1-t)*x+t*y) for x,y in zip(a,b))
black=(27,30,35); rubber=(44,46,49); edge=(14,16,20)
def vol():return VoxelVolume(W,L,H)
def solid(v,m,col,emi=False,material=MAT_SATIN):
 v.occ[m]=True;v.rgb[m]=col;v.emi[m]=emi;v.mat[m]=material

def ell(v,xyz,r,colour,p=2,emi=False):
 cx,cy,cz=xyz;rx,ry,rz=r; m=(abs((X-cx)/rx)**p+abs((Y-cy)/ry)**p+abs((Z-cz)/rz)**p)<=1
 solid(v,m,colour,emi); return m

def box(v,xyz,r,colour,emi=False): return ell(v,xyz,r,colour,7,emi)
def line(v,a,b,r,colour,emi=False):
 ax,ay,az=a;bx,by,bz=b;dx,dy,dz=bx-ax,by-ay,bz-az;t=np.clip(((X-ax)*dx+(Y-ay)*dy+(Z-az)*dz)/(dx*dx+dy*dy+dz*dz or 1),0,1)
 m=(X-ax-t*dx)**2+(Y-ay-t*dy)**2+(Z-az-t*dz)**2<=r*r;solid(v,m,colour,emi)

def front(v,mask,col,emi=False,depth=2):
 # Place actual raised material at the visible frontal voxel surfaces, not a flat sprite.
 hit=v.occ.any(axis=1); yy=(L-1)-np.argmax(v.occ[:,::-1,:],axis=1); zz,xx=np.nonzero(hit&mask)
 for k in range(depth):
  ys=np.clip(yy[zz,xx]+k,0,L-1); v.occ[zz,ys,xx]=True;v.rgb[zz,ys,xx]=col;v.emi[zz,ys,xx]=emi;v.mat[zz,ys,xx]=MAT_GLASS if emi else MAT_SATIN

def back(v,mask,col,depth=1):
 hit=v.occ.any(axis=1); yy=np.argmax(v.occ,axis=1); zz,xx=np.nonzero(hit&mask)
 for k in range(depth):
  ys=np.clip(yy[zz,xx]-k,0,L-1);v.occ[zz,ys,xx]=True;v.rgb[zz,ys,xx]=col;v.mat[zz,ys,xx]=MAT_SATIN

xx=X[:,0,:];zz=Z[:,0,:]
def circle(x0,z0,r):return (xx-x0)**2+(zz-z0)**2<=r*r

def frline(v,a,b,w,col,emi=False,depth=2):
 dx=b[0]-a[0]; dz=b[1]-a[1];t=np.clip(((xx-a[0])*dx+(zz-a[1])*dz)/(dx*dx+dz*dz or 1),0,1);front(v,(xx-a[0]-dx*t)**2+(zz-a[1]-dz*t)**2<=w*w,col,emi,depth)

def ring(v,cx,cz,r,c,glow,void=False):
 front(v,circle(cx,cz,r+0.65),c,False,3); front(v,circle(cx,cz,r),black,False,4);front(v,circle(cx,cz,r-.42),glow,True,5)
 if void:front(v,circle(cx,cz,max(.3,r-.9)),edge,False,6)
 else:front(v,circle(cx-.35,cz+.32,max(.3,r*.38)),mix(glow,(255,255,255),.65),True,6)

def add_rig(vid):
 m,t,e,head,shoulder,chest,body,extra=D[vid]; main,trim,glow=rgb(m),rgb(t),rgb(e); shad=mix(main,black,.45); hi=mix(main,trim,.7); subtle=mix(main,black,.22)
 isglow=vid>=8641; broad={'slender':.86,'athletic':1.,'stocky':1.09,'wide':1.23}[body]; armx=5.95*broad; hipx=2.65*broad; parts=[]; raw={}
 out=ROOT/'rigs'/f'v-{vid}'; out.mkdir(parents=True,exist_ok=True)
 def part(name,v,pivot,parent=None,axis='x'):
  pp=tuple([C+pivot[0]*S,C+pivot[1]*S,pivot[2]*S]); p=export_part(v,out,name,pivot=pp,parent=parent,axis=axis,limits=(-110,110) if axis else None); parts.append(p)
  a=Image.open(out/p['slices']).convert('RGBA'); nr=Image.open(out/p['normals']).convert('RGBA');d={'rgba':base64.b64encode(a.tobytes()).decode(),'normal':base64.b64encode(nr.tobytes()).decode()}
  for key in ['emissive','materials']:
   if key in p:d[key]=base64.b64encode(Image.open(out/p[key]).convert('RGBA').tobytes()).decode()
  raw[name]=d
 # Root pelvis. All limbs attach to independent pivots so the exact same source animates.
 v=vol(); ell(v,(0,0,11.1),(4.2*broad,2.85,2.3),rubber,4);box(v,(0,0,10.9),(3.65*broad,2.55,1.65),subtle)
 front(v,(abs(xx)<2.2*broad)&(zz>10.3)&(zz<12.2),trim);front(v,(abs(xx)<1.15)&(zz>10.8)&(zz<11.7),shad)
 part('pelvis',v,(0,0,11),None)
 # Upper torso: tapered waist, chest collar, back reactor or pack integrated as actual depth.
 v=vol();ell(v,(0,0,15.1),(4.5*broad,2.9,4.7),rubber,4);ell(v,(0,0,16.9),(4.7*broad,3.0,2.8),main,4);ell(v,(0,0,13.6),(3.45*broad,2.8,1.25),subtle,5)
 front(v,(abs(xx)<4.3*broad)&(zz>17.9)&(zz<19.0),hi);front(v,(abs(xx)<3.2*broad)&(zz>13.5)&(zz<14.1),shad)
 if chest in ('slab','plate','impact','compact','vest','web','canister','sensor'):
  front(v,(abs(xx)<3.4*broad)&(zz>15.8)&(zz<18.0),hi,False,3)
  front(v,(abs(xx)<2.2*broad)&(zz>16.0)&(zz<16.6),shad,False,4)
  if chest=='plate':front(v,(abs(xx)<1.85)&(zz>16.3)&(zz<17.3),rubber,False,4)
  if chest=='web':
   for s in [-1,1]:front(v,(abs(xx-s*2.2)<.45)&(zz>14.4)&(zz<18.0),shad,False,4)
  if chest=='vest':
   for s in [-1,1]:front(v,(abs(xx-s*1.55)<.48)&(zz>14.9)&(zz<16.7),trim,False,3)
  if chest=='impact':front(v,(abs(xx)<1.45)&(zz>15.0)&(zz<15.9),glow,isglow,4)
  if chest=='sensor':front(v,(abs(xx-2)<.75)&(abs(zz-17)<.55),glow,False,5)
  if chest=='canister':front(v,(abs(xx)<2)&(abs(zz-15)<.8),trim,False,4)
 if chest in ('chevron','taper','chevronlit','ribs','crack','cross','spine','straplit','strap','hoses'):
  for s in [-1,1]:
   frline(v,(s*3.6*broad,18.1),(s*.6,15.6),.7,trim,False,3)
   frline(v,(s*2.8*broad,15.2),(s*.8,14.2),.45,main,False,3)
  if chest in ('chevronlit','ribs'):
   for s in [-1,1]:
    for dz in [0,1.6] if chest=='ribs' else [0]:frline(v,(s*3.3*broad,16.9-dz),(s*.3,15.3-dz),.4,glow,True,4)
  if chest in ('strap','straplit'):frline(v,(-3.6,14.3),(3.4,18.2),.72,glow if chest.endswith('lit') else trim,chest.endswith('lit'),4)
  if chest=='crack':
   for a,b in [((-1.5,17.5),(.4,16.8)),((.4,16.8),(-.4,15.3)),((-.4,15.3),(1.0,14.1))]:frline(v,a,b,.42,glow,True,4)
  if chest=='spine':frline(v,(0,13.0),(0,18.9),.55,glow,True,4)
  if chest=='cross':
   for s in [-1,1]:frline(v,(s*3.,18),(-s*3.,14.8),.5,glow,True,4)
  if chest=='hoses':
   for s in [-1,1]:line(v,(s*3.8,1.7,18.8),(s*2.7,3.6,15),.65,trim)
 if chest in ('orb','bigorb','void','triple','dual','crescent','diamond','crystal','vents'):
  if chest in ('orb','bigorb','void'):ring(v,0,16.6,2.2 if chest=='bigorb' else 1.55,trim,glow,chest=='void')
  if chest=='triple':
   for h in [17.6,15.9,14.2]:ring(v,0,h,0.88,trim,glow)
  if chest=='dual':
   for s in [-1,1]:ring(v,s*1.85,16.6,1.05,trim,glow)
  if chest=='crescent':front(v,circle(0,17.0,1.8)&~circle(0,17.8,1.6),glow,True,4)
  if chest in ('diamond','crystal'):
   dd=(abs(xx)/(1.8 if chest=='diamond' else 1.1)+abs(zz-16.65)/(2.15 if chest=='diamond' else 1.65))
   front(v,dd<1.3,trim,False,3);front(v,dd<.95,glow,True,4);front(v,(dd<.52)&(xx<.2),mix(glow,(255,255,255),.62),True,5)
  if chest=='vents':
   front(v,(abs(xx)<3.3)&(abs(zz-16.5)<1.7),trim,False,3);front(v,(abs(xx)<2.7)&(abs(zz-16.5)<1.3),black,False,4)
   for x0 in [-2,-1,0,1,2]:front(v,(abs(xx-x0)<.23)&(abs(zz-16.5)<1.05),glow,True,5)
 # back: a true backpack and angular backplates; silhouette matches each reference style.
 box(v,(0,-2.9,16.5),(2.9*broad,1.15,2.8),subtle);back(v,(abs(xx)<2.2)&(abs(zz-16.5)<1.65),main,2)
 for s in [-1,1]:back(v,(abs(xx-s*1.7)<.35)&(zz>15.0)&(zz<18.0),glow if isglow else trim,2)
 if extra=='ruck':box(v,(1,-3.4,17.0),(2.8,1.8,3.4),trim);box(v,(1,-4.8,16.8),(2.25,.55,2.5),shad)
 if extra in ('tank','filters','thrusters'):
  for s in [-1,1]:ell(v,(s*2.6,-3.8,16.7),(1.25,1.25,3.6 if extra=='tank' else 2.7),trim,5);ell(v,(s*2.6,-4.4,14.7),(.85,.6,.8),glow if isglow else main,3,isglow)
 if extra in ('collar','rings') or shoulder=='collar':
  tor=((np.sqrt((X/1.0)**2+(Y/.72)**2)-4.4*broad)**2+(Z-19.5)**2)<.85**2
  solid(v,tor,trim);solid(v,tor&(Z>19.55),glow if extra=='rings' else hi,extra=='rings')
 # Real swiveling rubber shoulder socket connects the torso and parent arm hinge.
 for s in [-1,1]:ell(v,(s*(armx-.58),0,18.08),(1.15,1.2,1.1),rubber,3)
 part('torso',v,(0,0,11.7),'pelvis')
 # Helmet / visor shape is different from each class of armor. Front and side details occupy real voxels.
 v=vol(); hw={'dome':4.25,'eva':4.45,'square':4.1,'long':3.65,'swept':3.55,'hood':3.8,'blade':3.55,'boxbrow':3.9,'widevisor':4.15}.get(head,3.85); hh=4.25 if head in ('long','crest','blade') else 3.95; hz=23.0; hd=3.35 if head in ('dome','eva','long','swept') else 3.0
 p=2 if head in ('eva','dome','odst','halo') else (5 if head in ('square','boxbrow') else 3)
 ell(v,(0,0,hz),(hw*1.10,hd,hh),main,p);ell(v,(0,.4,hz-2.15),(hw*.94,hd*.94,1.35),shad,4);ell(v,(0,0,hz+2.3),(hw*.90,hd*.80,1.65),hi,4)
 # helmet visor base, different shapes using authored front-plane mask on actual voxel surfaces.
 if head=='eva':mask=((xx/3.35)**2+((zz-23.)/3.08)**2)<1
 elif head=='dome':mask=((xx/3.1)**2+((zz-23.0)/2.25)**2)<1
 elif head in ('goggles','twin'):mask=circle(-1.6,23.0,1.05)|circle(1.6,23.0,1.05)
 elif head=='mono':mask=circle(0,22.9,1.15)
 elif head=='vertical':mask=(abs(xx)<.48)&(zz>22.0)&(zz<26.2)
 elif head=='blind':mask=(abs(xx)<3.15)&(abs(zz-22.4)<.4)
 elif head in ('square','boxbrow','respirator','sensor','odst','swept','long','stripe','earpods','worn'):mask=(abs(xx)<hw*.90)&(zz>21.95+0.32*(abs(xx)>2.55))&(zz<24.05-(abs(xx)>2.9)*.35)
 else:mask=(abs(xx)<hw*.95)&(abs(zz-(22.05+abs(xx)*.43))<1.05)
 # fill dark visor border from morphological dilation, then actual colored visor.
 from scipy.ndimage import binary_dilation
 front(v,binary_dilation(mask,iterations=1),edge,False,2);front(v,mask,glow,head not in ('dome','blind') and (isglow or vid!=8621),3)
 if head not in ('vertical','mono','twin','goggles','blind'):
  front(v,mask&(zz>23.0)&(xx<-.35)&(xx>-1.65),mix(glow,(255,255,255),.52),False,4)
 if head in ('square','boxbrow','stripe','worn','tcrest','earpods'):
  box(v,(0,.1,26.0),(1.2,2.2,.85),trim)
 if head=='stripe':front(v,(abs(xx)<.55)&(zz>24.65),shad,False,2)
 if head in ('crest','blade','talon','tcrest','horns'):
  if head in ('crest','blade','tcrest','talon'):
   for s in [-1,1] if head=='talon' else [1]:line(v,(s*.4,0,25.1),(s*(1.9 if head=='talon' else .65),-.8,28.5 if head in ('blade','crest') else 27.4),.64,trim if head!='blade' else glow,head=='blade' and isglow)
  if head in ('horns','talon'):
   for s in [-1,1]:line(v,(s*2.6,1,24.0),(s*4.8,.2,26.9),.58,trim)
 if head in ('earpods','square','odst','sensor','blind','goggles','eva'):
  for s in [-1,1]:box(v,(s*hw*.95,-.05,23),(0.68,1.65,1.45),trim);box(v,(s*(hw+.2),0,23),(.24,.9,.72),glow if head in ('blind','earpods') else shad,isglow and head in ('blind','earpods'))
 if head=='respirator':
  for s in [-1,1]:ell(v,(s*2,2.3,21.5),(1.05,1.05,.95),trim,3)
  box(v,(0,3.0,21.0),(1.1,.55,.82),rubber)
 if head=='chin':box(v,(0,2.5,20.7),(1.6,1.2,.86),trim)
 if head=='sensor':box(v,(2.6,2.3,25),(1.15,.95,.95),rubber);box(v,(2.6,3.2,25),(.58,.35,.55),glow,True)
 if extra=='antenna' or head=='antenna':
  for s in [-1,1] if head=='antenna' else [1]:line(v,(s*3.8,-.9,23.6),(s*3.8,-.9,28.6),.74,trim)
 if head=='halo':ring(v,0,25.65,1.08,trim,glow)
 if vid==8621:
  # Recon: distinctive low swept wedge crown, rearward ridge extending beyond helmet casing.
  line(v,(0,-.8,26.2),(0,-3.6,24.9),.81,trim)
  for s in [-1,1]:line(v,(s*2.85,0,24.9),(s*2.4,-2.3,26),.58,main)
 if vid==8636:
  # Halo 2 refresh: pronounced cheek corners and brow ridge; different from Air Assault.
  for s in [-1,1]:line(v,(s*2.8,1.1,23.4),(s*3.8,1.5,21.75),.63,trim)
  box(v,(0,-.1,26.3),(1.35,1.55,.72),hi)
 if head=='hood':
  for s in [-1,1]:line(v,(s*3.3,2.2,22.3),(s*1.3,.2,27.0),.78,trim)
 back(v,(abs(xx)<1.5)&(zz>22)&(zz<25.6),trim,1)
 part('helmet',v,(0,0,19.6),'torso','z')
 # Each arm: shoulder plate independently sculpted; upper arm/elbow/forearm hierarchy.
 for s,side in [(-1,'L'),(1,'R')]:
  v=vol(); ell(v,(s*armx,0,16.3),(1.45,1.8,2.65),rubber,4)
  sw={'slim':1.55,'angular':2.15,'block':2.4,'heavy':3.05,'round':2.4,'fins':2.35,'wing':3.1,'mismatch':2.7 if s<0 else 2.0,'pods':2.6,'ice':2.55,'crystal':2.35,'scythes':2.8,'crescent':2.8,'float':2.35,'bars':1.65,'collar':2.05}.get(shoulder,2.1)
  sc=trim if shoulder=='mismatch' and s<0 else main; sz=18.3
  ell(v,(s*(armx+.35),0,sz),(sw,2.5,1.7 if shoulder=='slim' else 2.25),sc,5 if shoulder in ('block','heavy','pods') else 3)
  ell(v,(s*(armx+.55),0,sz+1.1),(sw*.76,2.0,1.1),hi,4)
  if shoulder=='crystal':
   # Actual faceted diamond pauldron: four planar faces, luminous central crystal and pale armor rim.
   dx=abs(X-s*(armx+.8));dy=abs(Y-.45);dz=abs(Z-19.0)
   gem=(dx/2.55+dy/2.10+dz/2.3)<1.2;solid(v,gem,trim)
   gem2=(dx/2.12+abs(Y-1.1)/2.0+dz/1.95)<1.;solid(v,gem2,glow,True)
   solid(v,gem2&(X<s*(armx+.8))&(Z>19),mix(glow,(255,255,255),.6),True)
  if shoulder in ('wing','fins','ice','scythes','crescent'):
   line(v,(s*(armx-.4),.4,18.7),(s*(armx+sw+.75),-.25,21.05 if shoulder in ('wing','ice','scythes') else 20.1),.9,trim)
   if shoulder in ('ice','crystal','crescent','scythes'):line(v,(s*(armx+sw*.45),.8,19.1),(s*(armx+sw+.4),.5,21.65),.51,glow if isglow else trim,isglow)
  if shoulder=='crescent':
   # C-shaped rising crescent built from voxels with actual concave inner cut.
   xo=s*(armx+.75); r=np.sqrt(((X-xo)/1.08)**2+((Z-19.5)/1.)**2)
   cres=(r>1.7)&(r<2.65)&(abs(Y)<1.2)&((Z>18.5)|(abs(X-xo)>1.8));solid(v,cres,trim);solid(v,cres&(Z>19.4),glow,True)
  if shoulder=='float':ell(v,(s*(armx+2.15),0,21.4),(2.2,1.38,.66),trim,4);ell(v,(s*(armx+2.15),0,20.75),(1.62,1.0,.42),glow,4,True)
  if shoulder=='bars':
   for hh in [20,21.5]:box(v,(s*(armx+1.8),0,hh),(1.75,.57,.32),glow,True)
  if shoulder=='pods':box(v,(s*(armx+1.4),0,18.8),(1.85,2,1.72),trim);box(v,(s*(armx+1.4),2.0,18.8),(.78,.38,.8),glow,isglow)
  if extra=='shoulderlight':ring(v,s*(armx+.65),18.6,1.0,trim,glow)
  elif isglow and shoulder not in ('wing','ice','crystal','float','bars'):frline(v,(s*(armx+.4),19.1),(s*(armx+sw*.70),18.2),.38,glow,True,3)
  if extra=='shield' and s<0:box(v,(s*(armx+1.55),.8,17.9),(2.1,2.15,2.8),trim)
  part('upper'+side,v,(s*armx,0,18.2),'torso')
  v=vol();ell(v,(s*armx,0,12.9),(1.45,1.65,2.65),rubber,4)
  thick=2.30 if extra in ('gauntlet','drill') else 1.64
  ell(v,(s*armx,.0,13.4),(thick,1.85,1.95),main,4);ell(v,(s*armx,.0,14.4),(thick*.87,1.74,.8),hi,4)
  ell(v,(s*armx,.25,10.8),(1.22,1.1,1.15),black,4)
  if isglow:front(v,(abs(xx-s*armx)<.52)&(zz>12.5)&(zz<14.3),glow,True,3)
  if extra=='bladecuff' and s<0:line(v,(s*armx,.55,12.7),(s*(armx+.8),1.9,9.75),.65,glow,True)
  if extra=='drill' and s>0:ell(v,(s*armx,1.0,11.1),(1.55,1.85,2.25),trim,3)
  part('lower'+side,v,(s*armx,0,15.0),'upper'+side)
 # Leg armor: thigh, shins, articulated foot. Knee cap and boot remain 3D.
 for s,side in [(-1,'L'),(1,'R')]:
  v=vol();ell(v,(s*hipx,0,8.5),(2.05*broad,2.15,2.85),rubber,4);ell(v,(s*hipx,.5,8.55),(1.78*broad,2.0,2.0),main,4);front(v,(abs(xx-s*hipx)<1.12)&(zz>8.7)&(zz<10.1),hi,False,2);part('thigh'+side,v,(s*hipx,0,11.1),'pelvis')
  v=vol();ell(v,(s*hipx,0,4.3),(1.64*broad,1.75,2.65),rubber,4);ell(v,(s*hipx,.15,4.45),(1.76*broad,1.75,2.3),main,4);ell(v,(s*hipx,.75,6.25),(1.7*broad,1.65,1.25),trim,4)
  if isglow:front(v,(abs(xx-s*hipx)<.51)&(zz>5.9)&(zz<6.8),glow,True,3)
  if extra=='thrusters':line(v,(s*hipx,-.8,3.2),(s*hipx,-.8,5.1),.6,glow,True)
  part('shin'+side,v,(s*hipx,0,6.2),'thigh'+side)
  v=vol();box(v,(s*hipx,.35,1.25),(1.98*broad,2.3,1.23),main);box(v,(s*hipx,.95,.62),(1.95*broad,2.3,.53),black);ell(v,(s*hipx,1.25,1.7),(1.72*broad,1.68,.65),trim,5);part('foot'+side,v,(s*hipx,0,2.4),'shin'+side)
 rig=write_rig_manifest(out,parts,(W,L,H)); data=json.loads(rig.read_text()); data['buffers']=raw; data['visualId']=f'V-{vid}';data['artSpec']=D[vid]; (out/'bake-input.json').write_text(json.dumps(data,separators=(',',':')))
 return data
if __name__=='__main__':
 ids=[int(i) for i in sys.argv[1:]] or list(D)
 for i in ids:add_rig(i);print('SCULPT',i,flush=True)
