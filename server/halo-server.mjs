// Same-origin HTTP server for the canary. Run behind the existing HTTPS ingress.
// Serve only vetted static alpha asset roots, not repository source or secrets.
import http from 'node:http';
import {resolve,extname,sep} from 'node:path';
import {statSync,createReadStream,realpathSync} from 'node:fs';
import {haloConfig,MAX_SAVE_BYTES} from './halo-google.mjs';
import {openStore} from './halo-store.mjs';
import {createApi} from './halo-api.mjs';
import {createHaloCoop} from './halo-coop.mjs';
const cfg=haloConfig(process.env), root=realpathSync(process.env.STATIC_ROOT||process.cwd());
const store=openStore(process.env.SQLITE_PATH||'/data/halo.sqlite');
const api=createApi(cfg,store), coop=createHaloCoop(cfg,store,{enabled:process.env.HALO_COOP_ENABLED==='true'}), port=Number(process.env.PORT||8080);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.ico':'image/x-icon','.webmanifest':'application/manifest+json','.txt':'text/plain; charset=utf-8'};
const allowRoots=new Set(['assets','css','js','tiles-r2','art','artist','balloon-battle','balloon-r3','wiki']);
const allowFiles=new Set(['index.html','manifest.webmanifest','sw.js','favicon.ico','version.json','public-flags.json','privacy.html','LICENSE','NOTICE','CREDITS.md']);
const security={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"frame-ancestors 'none'; connect-src 'self'; script-src 'self' 'unsafe-inline' blob:; object-src 'none'; base-uri 'self'; media-src 'none'"};
const reply=(res,status,body)=>{res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store',...security});res.end(body);};
const server=http.createServer(async(req,res)=>{
  try {
    if(!req.url?.startsWith('/')||req.url.startsWith('//'))return reply(res,400,'Bad request');
    const u=new URL(req.url,'http://localhost');
    if(u.pathname==='/healthz')return reply(res,200,'ok');
    if(u.pathname.startsWith('/api/')){
      // The ingress must preserve Host. Never trust caller-supplied forwarded origin.
      const origin=cfg.origin||'http://localhost';
      if(cfg.origin && req.headers.host!==new URL(cfg.origin).host)return reply(res,403,'Wrong host');
      const parts=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>MAX_SAVE_BYTES+4096){reply(res,413,'Too large');req.destroy();return;}parts.push(chunk);}
      const headers=new Headers();
      for(const [k,v] of Object.entries(req.headers)){if(v!==undefined)headers.set(k,Array.isArray(v)?v.join('; '):v);}
      const method=req.method||'GET';
      const request=new Request(origin+u.pathname+u.search,{method,headers,...(['GET','HEAD'].includes(method)?{}:{body:Buffer.concat(parts)})});
      const response=await (u.pathname.startsWith('/api/coop/')?coop.api(request):api(request));
      const out={...security};
      for(const [k,v] of response.headers){if(k!=='set-cookie')out[k]=v;}
      const cookies=response.headers.getSetCookie();if(cookies.length)out['Set-Cookie']=cookies;
      res.writeHead(response.status,out);res.end(Buffer.from(await response.arrayBuffer()));return;
    }
    if(!['GET','HEAD'].includes(req.method))return reply(res,405,'Method not allowed');
    let name;try{name=decodeURIComponent(u.pathname).replace(/^\/+/, '')||'index.html';}catch{return reply(res,400,'Bad path');}
    if(name.split('/').some(x=>x.startsWith('.')||x.includes('\\')))return reply(res,404,'Not found');
    if(name==='privacy')name='privacy.html';
    if(name==='types'||name==='types/')name='wiki/types/index.html';
    if(name==='wiki'||name==='wiki/')name='wiki/index.html';
    if(name.startsWith('wiki/')&&name.endsWith('/'))name+='index.html';
    if(name==='js/data/music.js'||/\.(mp3|ogg|wav|m4a|mid|midi)$/i.test(name))return reply(res,404,'Audio not available');
    if(!allowFiles.has(name)&&!allowRoots.has(name.split('/')[0]))return reply(res,404,'Not found');
    let path=realpathSync(resolve(root,name));
    if(name.startsWith('wiki/')&&statSync(path).isDirectory())path=realpathSync(resolve(path,'index.html'));
    if(!path.startsWith(root+sep))return reply(res,404,'Not found');
    const st=statSync(path);if(!st.isFile())return reply(res,404,'Not found');
    res.writeHead(200,{...security,'Content-Type':mime[extname(path)]||'application/octet-stream','Content-Length':st.size,'Cache-Control':'no-cache'});
    if(req.method==='HEAD')res.end();else createReadStream(path).pipe(res);
  }catch{if(!res.headersSent)reply(res,404,'Not found');else res.end();}
});
coop.attach(server);
// Explicit loopback fixture binding; deployed default remains unchanged.
server.listen(port,process.env.HOST==='127.0.0.1'?'127.0.0.1':'0.0.0.0',()=>console.log('Halo self-hosted server listening; Google sign-in '+(cfg.enabled?'enabled':'disabled')));
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{coop.close();server.close(()=>{store.close();process.exit(0);});});
