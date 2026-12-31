import {startGoogle,callbackGoogle,sessionIdentity,logoutGoogle,MAX_SAVE_BYTES} from './halo-google.mjs';
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail=(error,status)=>json({error},status);
export function createApi(cfg,store,{fetchImpl=globalThis.fetch,now=()=>Date.now()}={}) {
  return async function api(request) {
    const url=new URL(request.url), method=request.method;
    if (url.origin!==cfg.origin) return fail('origin',403);
    if (url.pathname==='/api/config' && method==='GET') return json({googleLogin:cfg.enabled});
    if (!cfg.enabled) return fail('disabled',404);
    if (['PUT','POST','DELETE'].includes(method) && request.headers.get('Origin')!==cfg.origin) return fail('origin',403);
    try {
      if (url.pathname==='/api/auth/google/start' && method==='GET') return startGoogle(request,cfg,{now:now()});
      if (url.pathname==='/api/auth/google/callback' && method==='GET') return callbackGoogle(request,cfg,store,{fetchImpl,now:now()});
      if (url.pathname==='/api/auth/logout' && method==='POST'){
        const identity=await sessionIdentity(cfg,request,store,now());
        if(identity && request.headers.get('X-Halo-Account')!==identity.scope)return fail('account-changed',409);
        return logoutGoogle(cfg,request,store,now());
      }
      if (url.pathname!=='/api/save') return fail('not-found',404);
      const identity=await sessionIdentity(cfg,request,store,now());
      if (!identity) return method==='GET'?json({signedIn:false,save:null,rev:0,updatedAt:0}):fail('signed-out',401);
      if (method==='GET') return json({signedIn:true,scope:identity.scope,...store.read(identity.account)});
      if (method!=='PUT') return fail('method',405);
      // This header is a consistency fence, not authentication: a tab whose cookie
      // now belongs to another family member must NEVER upload the previous save.
      if (request.headers.get('X-Halo-Account')!==identity.scope) return fail('account-changed',409);
      if (Number(request.headers.get('Content-Length')||0)>MAX_SAVE_BYTES+4096) return fail('too-large',413);
      const text=await request.text();
      if (Buffer.byteLength(text)>MAX_SAVE_BYTES+4096) return fail('too-large',413);
      let body; try {body=JSON.parse(text);} catch {return fail('bad-save',400);}
      const save=body?.save,rev=body?.rev;
      if (!Number.isSafeInteger(rev)||rev<0||!save||typeof save!=='object'||Array.isArray(save)||
          !Number.isSafeInteger(save.created)||save.created<0||!Number.isSafeInteger(save.updated)||save.updated<0) return fail('bad-save',400);
      // Reject prototype-pollution keys before allowing a save back into the game.
      const stack=[save];
      while(stack.length){const obj=stack.pop();for(const key of Object.keys(obj)){
        if (['__proto__','prototype','constructor'].includes(key)) return fail('bad-save',400);
        if (obj[key]&&typeof obj[key]==='object') stack.push(obj[key]);
      }}
      if (Buffer.byteLength(JSON.stringify(save))>MAX_SAVE_BYTES) return fail('too-large',413);
      let comparedDigest=null;
      if(body.resolution!==undefined){
        const r=body.resolution;
        if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==2||r.mode!=='replace-compared'||
          typeof r.previous!=='string'||!/^[0-9a-f]{64}$/.test(r.previous))return fail('bad-resolution',400);
        comparedDigest=r.previous;
      }
      if(request.headers.get('X-Halo-Armory-Version')!=='1'&&store.read(identity.account).save?.armoryMigration)return json({error:'armory-update-required'},409);
      if(request.headers.get('X-Halo-Copy-Version')!=='1'&&store.read(identity.account).save?.copyMigration)return json({error:'armor-copy-update-required'},409);
      if(request.headers.get('X-Halo-Roster-Version')!=='1'&&(Object.hasOwn(save,'owned')||Object.hasOwn(save,'shiny')||store.read(identity.account).save?.rosterMigration))return json({error:'armor-roster-update-required'},409);
      const stamp=now();
      if (!store.write(identity.account,save,rev,stamp,comparedDigest)) return json({error:'conflict',rev:store.read(identity.account).rev},409);
      return json({rev:rev+1,updatedAt:stamp});
    } catch {return fail('unavailable',503);}
  }
}
