/* Halo alpha's optional same-origin Google save client. Account scope is an
   opaque consistency fence, not identity or authorization. The server's
   verified session always selects the account. Guest saves never migrate. */
G.HaloAccount = (() => {
  const $=id=>document.getElementById(({ 'halo-account-status':'login-mode','halo-signin':'btn-gsi','halo-signout':'btn-logout','halo-launch':'regions-play' })[id]||id);
  let scope=null,rev=0,ack=null,blocked=false,dirty=false,pushing=null,timer=null,available=false;
  let remote=null,forceLogin=false;
  let lastStatus='Checking progress…'; const status=text=>{lastStatus=text;const node=$('halo-account-status');const redundant=text==='Local progress · sign in to start your own account save';node.textContent=redundant?'':text;node.classList.toggle('hidden',redundant);$('user-pill').title=redundant?'':text;};
  const visible=(id,show)=>$(id)?.classList.toggle('hidden',!show);
  const metaKey=()=> 'halo.pristine.account.sync.'+scope;
  const cacheKey=()=> 'ps.save.halo-pristine-account-'+scope;
  function read(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
  function remember(){try{localStorage.setItem(metaKey(),JSON.stringify({rev,ack}));}catch{status('Account save reached server; browser metadata could not be stored.');}}
  async function request(path,opts={}){
    const r=await fetch(path,{credentials:'same-origin',cache:'no-store',...opts});
    const body=await r.json().catch(()=>null);
    return {status:r.status,body};
  }
  function warn(text,conflict=false){
    blocked=conflict;status(text);visible('halo-resolve',conflict);visible('halo-retry',!conflict && !!scope);
    if(conflict)$('halo-launch').disabled=true;
  }
  function schedule(){
    if(!scope||blocked)return;
    dirty=true;status('Account save pending…');
    clearTimeout(timer);timer=setTimeout(()=>{timer=null;flush();},500);
  }
  async function flush(){
    if(!scope||blocked)return false;
    clearTimeout(timer);timer=null;
    if(pushing){await pushing;return dirty?flush():!blocked;}
    const snapshot=G.DB.storedCopy;
    if(!snapshot||G.DB.foreign||snapshot.updated!==G.DB.save?.updated){
      warn('Another tab changed this save. Resolve the account copy before continuing.',true);return false;
    }
    if(!dirty && snapshot.updated===ack)return true;
    delete snapshot.base;
    dirty=false;
    const sentStamp=snapshot.updated;
    const task=(async()=>{
      try{
        const r=await request('/api/save',{method:'PUT',headers:{'Content-Type':'application/json','X-Halo-Account':scope},body:JSON.stringify({rev,save:snapshot})});
        if(r.status===409){dirty=true;warn(r.body?.error==='account-changed'?'Account changed in another tab. Sign in to the original account again.':'Progress changed on another device. Load the cloud copy to continue.',true);return false;}
        if(r.status===401){dirty=true;warn('Google session expired. Sign in again to sync your own progress.',true);return false;}
        if(r.status!==200||!Number.isSafeInteger(r.body?.rev))throw Error('Save unavailable');
        rev=r.body.rev;ack=sentStamp;remember();
        visible('halo-retry',false);
        status(dirty?'Account save pending…':'Signed in · progress synced');
        return true;
      }catch{dirty=true;warn('Account save pending on this browser. Retry when connected.');return false;}
    })();
    pushing=task;
    const ok=await task;pushing=null;
    if(ok&&dirty&&!blocked)schedule();
    return ok;
  }
  async function init(){
    try{forceLogin=sessionStorage.getItem('halo.returnLogin')==='1';sessionStorage.removeItem('halo.returnLogin');}catch{}
    const logout=$('halo-signout');logout.style.removeProperty('display');logout.classList.remove('hidden');
    logout.textContent='Login';logout.title='Return to sign-in';
    addEventListener('halo-account-restored',()=>G.Flow.afterLogin());
    visible('halo-retry',false);visible('halo-resolve',false);
    $('halo-signin').onclick=()=>{location.assign('/api/auth/google/start');};
    $('halo-retry').onclick=()=>{flush();};
    $('halo-signout').onclick=async()=>{
      if(!scope){G.Flow.toLogin();return;}
      $('halo-signout').disabled=true;
      if(!blocked && (dirty || G.DB.storedCopy?.updated!==ack) && !await flush()){
        $('halo-signout').disabled=false;return;
      }
      if(blocked&&!confirm('Sign out? Pending progress stays isolated to this account in this browser.')){$('halo-signout').disabled=false;return;}
      try{const response=await request('/api/auth/logout',{method:'POST',headers:{'X-Halo-Account':scope}});if(response.status!==200)throw Error();try{sessionStorage.setItem('halo.returnLogin','1');}catch{}location.reload();}
      catch{status('Sign-out failed. Try again.');$('halo-signout').disabled=false;}
    };
    $('halo-resolve').onclick=async()=>{
      try{
        const current=await request('/api/save');
        if(!current.body?.signedIn||current.body.scope!==scope){status('Sign in to the original account to recover its saved progress.');return;}
        if(!confirm('Load this account’s cloud progress? The local pending copy will be retained as an account-specific backup.'))return;
        const backup=G.DB.storedCopy;
        if(backup)localStorage.setItem('halo.pristine.account.backup.'+scope+'.'+Date.now(),JSON.stringify(backup));
        remote=current.body;rev=remote.rev;ack=remote.save?.updated??null;
        blocked=false;dirty=false;
        G.DB.playHaloAccount(scope,remote.save,false);
        dispatchEvent(new Event('halo-account-restored'));
        remember();visible('halo-resolve',false);$('halo-launch').disabled=false;
        status('Signed in · cloud copy loaded');
      }catch{status('Cloud copy unavailable. Your current save was not replaced.');}
    };
    try{
      // Keep download/local alpha usable with no server. Never contact upstream.
      if(location.protocol!=='https:')throw Error('local');
      const configuration=await request('/api/config');
      if(configuration.body?.googleLogin!==true)throw Error('disabled');
      available=true;
      remote=(await request('/api/save')).body;
      if(remote?.signedIn && /^[a-f0-9]{64}$/.test(remote.scope||'')&&Number.isSafeInteger(remote.rev)){
        scope=remote.scope;rev=remote.rev;
        const cached=read(cacheKey())||read('ps.save.halo-account-'+scope),meta=read(metaKey())||read('halo.account.sync.'+scope);
        const localSnapshot=cached?{...cached}:null; if(localSnapshot)delete localSnapshot.base;
        const same=!!remote.save&&JSON.stringify(localSnapshot)===JSON.stringify(remote.save);
        const pending=!!cached&&!!meta&&cached.updated!==meta.ack&&!same;
        ack=remote.save?.updated??null;
        G.DB.playHaloAccount(scope,remote.save,pending);
        visible('halo-signout',true);logout.textContent='Sign out';logout.title='Sign out of Google';
        if(pending && meta.rev!==remote.rev){
          dirty=true;warn('Progress changed on another device. Load the cloud copy to continue.',true);
        }else{
          if(pending){ack=meta.ack;dirty=true;}
          remember();status(pending?'Signed in · save pending':'Signed in · progress synced');
        }
        G.DB.onCommit(schedule);
        G.DB.onForeign(()=>warn('Another tab changed this account. Load the cloud copy to continue.',true));
        addEventListener('online',()=>{if(dirty&&!blocked)flush();});
        // Best effort only; pending progress remains in the account-scoped browser cache.
        addEventListener('pagehide',()=>{if(!scope||blocked||!dirty||pushing)return;const snap=G.DB.storedCopy;if(!snap||G.DB.foreign||snap.updated!==G.DB.save?.updated)return;delete snap.base;const body=JSON.stringify({rev,save:snap});if(new Blob([body]).size<60000)fetch('/api/save',{method:'PUT',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json','X-Halo-Account':scope},body}).catch(()=>{});});
        if(dirty&&!blocked)schedule();
        return;
      }
      if(remote?.signedIn!==false)throw Error('unavailable');
    }catch{scope=null;}
    G.DB.playLocal();
    visible('halo-signin',available);
    status(available?'Local progress · sign in to start your own account save':'Playing locally · Google sync unavailable');
    const q=new URLSearchParams(location.search);
    if(q.get('login')==='google'&&q.get('status')==='error')status('Google sign-in failed. Try again when available.');
  }
  function paintLogin(){
    $('login-cloud').classList.remove('hidden');
    $('btn-gsi').classList.remove('hidden');$('btn-gsi').disabled=!available;
    $('gsi-text').textContent='Sign in with Google';
    $('login-cloud-note').classList.toggle('hidden',available);
    $('login-cloud-note').textContent=available?'':'Google sign-in unavailable. Local play is available.';
    status(lastStatus);
  }
  return {init,canPlay:()=>!blocked,flush,paintLogin,get signedIn(){return !!scope;},get accountScope(){return scope;},get available(){return available;},get forceLogin(){return forceLogin;},get statusText(){return lastStatus;}};
})();
