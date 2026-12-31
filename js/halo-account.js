/* Halo alpha's optional same-origin Google save client. Account scope is an
   opaque consistency fence, not identity or authorization. The server's
   verified session always selects the account. Guest saves never migrate. */
G.HaloAccount = (() => {
  const $=id=>document.getElementById(({ 'halo-account-status':'login-mode','halo-signin':'btn-gsi','halo-signout':'btn-logout','halo-launch':'regions-play' })[id]||id);
  let scope=null,rev=0,ack=null,blocked=false,dirty=false,pushing=null,timer=null,available=false;
  let remote=null,forceLogin=false;
  let tabBlock=false,pendingTab=null,reconciling=null;
  // Per-tab, account-scoped recovery journal. Multiple browser tabs never overwrite
  // each other's comparison intent. A new tab can resume a matching closed-tab choice.
  const journalOwner=(()=>{try{const k='halo.pristine.tab-resolution-owner',old=sessionStorage.getItem(k);
    if(old&&/^[a-z0-9-]{8,80}$/i.test(old))return old;
    const next=crypto.randomUUID();sessionStorage.setItem(k,next);return next;
  }catch{return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}})();
  const journalPrefix=()=> 'halo.pristine.account.tabchoice.'+scope+'.';
  const journalKey=()=>journalPrefix()+journalOwner;
  const clone=v=>JSON.parse(JSON.stringify(v));
  const equal=(a,b)=>G.DB.sameProgress(a,b);
  let lastStatus='Checking progress…'; const status=text=>{lastStatus=text;const node=$('halo-account-status');const redundant=text==='Local progress · sign in to start your own account save';node.textContent=redundant?'':text;node.classList.toggle('hidden',redundant);$('user-pill').title=redundant?'':text;};
  const visible=(id,show)=>$(id)?.classList.toggle('hidden',!show);
  const metaKey=()=> 'halo.pristine.account.sync.'+scope;
  const cacheKey=()=> 'ps.save.halo-pristine-account-'+scope;
  function read(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
  function remember(){try{localStorage.setItem(metaKey(),JSON.stringify({rev,ack}));return true;}catch{status('Account save reached server; browser metadata could not be stored.');return false;}}
  function journals(){
    const out=[];
    try{for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);if(!key?.startsWith(journalPrefix()))continue;
      const raw=localStorage.getItem(key),v=JSON.parse(raw);
      if(v?.v===1&&v.scope===scope&&v.chosen&&typeof v.chosen==='object'&&Array.isArray(v.rejected))
        out.push({key,raw,v});
    }}catch{return null;}
    return out;
  }
  function persistTab(p){
    try{
      const {binding,...data}=p,raw=JSON.stringify({v:1,...data,at:Date.now()});
      localStorage.setItem(journalKey(),raw);
      return localStorage.getItem(journalKey())===raw;
    }catch{return false;}
  }
  function finishJournals(chosen){
    const all=journals();if(!all)return false;
    try{for(const x of all)if(equal(x.v.chosen,chosen)&&localStorage.getItem(x.key)===x.raw)localStorage.removeItem(x.key);
      return true;
    }catch{return false;}
  }
  async function request(path,opts={}){
    const r=await fetch(path,{credentials:'same-origin',cache:'no-store',...opts});
    const body=await r.json().catch(()=>null);
    return {status:r.status,body};
  }
  function warn(text,conflict=false){
    blocked=conflict||tabBlock;status(text);$('halo-resolve').textContent=tabBlock?G.L('halo.save.retryComparison'):'Load cloud copy';visible('halo-resolve',blocked);visible('halo-retry',!blocked && !!scope);
    if(blocked)$('halo-launch').disabled=true;
  }
  function schedule(){
    if(!scope)return;
    if(G.DB.foreign||G.DB.heldTab){tabConflictPending();return;}
    if(blocked)return;
    dirty=true;status('Account save pending…');
    clearTimeout(timer);timer=setTimeout(()=>{timer=null;flush();},500);
  }
  async function flush(){
    if(!scope||blocked)return false;
    if(G.DB.foreign||G.DB.heldTab){tabConflictPending();return false;}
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
        const r=await request('/api/save',{method:'PUT',headers:{'Content-Type':'application/json','X-Halo-Account':scope,'X-Halo-Armory-Version':'1','X-Halo-Copy-Version':'1','X-Halo-Roster-Version':'1'},body:JSON.stringify({rev,save:snapshot})});
        if(r.status===409){dirty=true;warn(r.body?.error==='account-changed'?'Account changed in another tab. Sign in to the original account again.':'Progress changed on another device. Load the cloud copy to continue.',true);return false;}
        if(r.status===401){dirty=true;warn('Google session expired. Sign in again to sync your own progress.',true);return false;}
        if(r.status!==200||!Number.isSafeInteger(r.body?.rev))throw Error('Save unavailable');
        rev=r.body.rev;ack=sentStamp;remote={signedIn:true,scope,rev,save:clone(snapshot)};remember();
        visible('halo-retry',false);
        status(tabBlock?G.L('halo.save.accountTabPending'):dirty?'Account save pending…':'Signed in · progress synced');
        return true;
      }catch{dirty=true;warn('Account save pending on this browser. Retry when connected.');return false;}
    })();
    pushing=task;
    const ok=await task;pushing=null;
    if(ok&&dirty&&!blocked)schedule();
    return ok;
  }
  function tabConflictPending(){
    if(!scope)return;
    tabBlock=true;blocked=true;
    clearTimeout(timer);timer=null;
    warn(G.L('halo.save.accountTabPending'),true);
  }
  const scoped=body=>!!body?.signedIn&&body.scope===scope&&Number.isSafeInteger(body.rev);
  function localCopy(){
    const snap=G.DB.storedCopy;
    if(!snap||G.DB.foreign||G.DB.heldTab||!equal(snap,G.DB.save))return null;
    delete snap.base;
    return snap;
  }
  function localMatches(p){
    return !!p && p.scope===scope && G.DB.sameSession(p.binding) && equal(localCopy(),p.chosen);
  }
  function clearTabConflict(body){
    // Local copy is verified semantically identical to the server result. Stamps are
    // local metadata only; never rewrite progress to make them match.
    const local=localCopy();
    if(!scoped(body)||!local||!equal(local,body.save))return false;
    rev=body.rev;ack=local.updated;remote=clone(body);dirty=false;
    if(!remember()||!finishJournals(local)){issueTabError('storage');return false;}
    blocked=false;tabBlock=false;pendingTab=null;$('halo-resolve').textContent='Load cloud copy';
    visible('halo-resolve',false);visible('halo-retry',false);$('halo-launch').disabled=false;
    status('Signed in · progress synced');
    return true;
  }
  async function sendTabSelection(p,body){
    if(!scoped(body)||!localMatches(p))return {ok:false,reason:'changed'};
    if(!persistTab(p))return {ok:false,reason:'storage'};
    // The rejected server copy also remains recoverable locally, including a previously
    // acknowledged base. No upload happens if this backup could not be retained.
    if(body.save&&!G.DB.backupTabChoice(body.save))return {ok:false,reason:'storage'};
    let snap=localCopy();
    if(!snap||!equal(snap,p.chosen)||!G.DB.sameSession(p.binding))
      return {ok:false,reason:'changed'};
    let r;
    try{
      const payload={rev:body.rev,save:snap};
      if(p.explicit){
        const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(body.save)));
        payload.resolution={mode:'replace-compared',previous:Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')};
      }
      // Digest calculation yields to routine writers. Re-acquire the exact durable
      // guard after the async step, provided the selected substantive copy agrees.
      snap=localCopy();const guard=G.DB.snapshotGuard();
      if(!snap||!equal(snap,p.chosen)||!G.DB.validSnapshot(guard)||!localMatches(p))return {ok:false,reason:'changed'};
      payload.save=snap;
      r=await request('/api/save',{method:'PUT',headers:{'Content-Type':'application/json','X-Halo-Account':p.scope,'X-Halo-Armory-Version':'1','X-Halo-Copy-Version':'1','X-Halo-Roster-Version':'1'},body:JSON.stringify(payload)});
    }
    catch{return {ok:false,reason:'network'};}
    if(r.status===409)return {ok:false,reason:r.body?.error==='account-changed'?'identity':'changed'};
    if(r.status===401)return {ok:false,reason:'identity'};
    if(r.status!==200||!Number.isSafeInteger(r.body?.rev))return {ok:false,reason:'network'};
    // A later local update must not be acknowledged as the uploaded copy.
    let accepted;
    try{accepted=(await request('/api/save')).body;}catch{return {ok:false,reason:'network'};}
    if(!scoped(accepted)||scope!==p.scope||!G.DB.sameSession(p.binding))return {ok:false,reason:'identity'};
    if(accepted.rev<r.body.rev||!equal(accepted.save,snap))return {ok:false,reason:'changed'};
    remote=clone(accepted);rev=accepted.rev;ack=snap.updated;remember();
    return clearTabConflict(accepted)?{ok:true}:{ok:false,reason:equal(localCopy(),accepted.save)?'storage':'changed'};
  }
  function issueTabError(reason){
    if(reason==='changed'){warn(G.L('halo.save.conflictChanged'),true);return;}
    const key=reason==='identity'?'halo.save.accountChanged':reason==='storage'?'halo.save.conflictStorage':'halo.save.accountRetry';
    warn(G.L(key),true);
  }
  async function reconcileTab(){
    if(reconciling)return reconciling;
    const task=(async()=>{
      // A previous ordinary request may still be completing. Wait for its definitive
      // result, then GET the actual authorized revision before any tab-choice CAS.
      if(pushing)await pushing;
      let failedRev=null, failedProgress=null, failedChosen=null;
      for(;;){
        let p=pendingTab;
        if(!p||!scope||p.scope!==scope||G.DB.foreign||G.DB.heldTab)return false;
        if(!localMatches(p)){
          const local=localCopy();
          if(!local||!G.DB.sameSession(p.binding)){issueTabError('changed');return false;}
          // A genuinely changed local copy must be compared explicitly, not uploaded
          // under an earlier decision. Strip automatic overwrite eligibility.
          if(!G.DB.backupTabChoice(p.chosen)){issueTabError('storage');return false;}
          p=pendingTab={...p,chosen:clone(local),rejected:[],lastRejected:null,explicit:false,allowBase:false,binding:G.DB.snapshotGuard()};
          if(!persistTab(p)){issueTabError('storage');return false;}
          G.UI.toast(G.L('halo.save.conflictChanged'),4500);
        }
        let current;
        try{current=(await request('/api/save')).body;}catch{issueTabError('network');return false;}
        if(!scoped(current)){issueTabError('identity');return false;}
        if(!localMatches(p)){issueTabError('changed');return false;}
        if(equal(current.save,p.chosen))return clearTabConflict(current);
        if(failedRev===current.rev&&equal(failedProgress,current.save)&&equal(failedChosen,p.chosen)){
          issueTabError('network');return false;
        }
        // Only the exact rejected comparison or unchanged, previously acknowledged
        // server base can be superseded by the explicit choice. A third save always
        // gets its own confirmation, even if it appears to have less progress.
        const eligible=(p.rejected.some(v=>equal(current.save,v))||
          (p.allowBase&&p.base&&current.rev===p.base.rev&&equal(current.save,p.base.save))) &&
          (!G.DB.hasHigherArmorRanks(p.chosen,current.save)||equal(current.save,p.lastRejected));
        let result;
        if(eligible)result=await sendTabSelection(p,current);
        else{
          if(!current.save){issueTabError('identity');return false;}
          // No inferred preference. The player compares the actual server save with
          // the locally selected copy; the comparison stays frozen during confirmation.
          result=await G.Cloud.haloAccountDialog(clone(current.save),clone(p.chosen),async which=>{
            let fresh;
            try{fresh=(await request('/api/save')).body;}catch{return {ok:false,reason:'network'};}
            if(!scoped(fresh))return {ok:false,reason:'identity'};
            if(!localMatches(p)||!equal(fresh.save,current.save))return {ok:false,reason:'changed'};
            if(which==='other'){
              if(!fresh.save)return {ok:false,reason:'changed'};
              const adopted=G.DB.adoptHaloComparison(p.binding,p.chosen,fresh.save);
              if(!adopted.ok)return adopted;
              // Loading older server data can apply an existing save migration: keep
              // both original copies, then persist the migrated equivalent via CAS.
              if(equal(adopted.chosen,fresh.save))return clearTabConflict(fresh)?{ok:true}:{ok:false,reason:'changed'};
              const migrated={...p,explicit:true,chosen:adopted.chosen,binding:G.DB.snapshotGuard()};
              pendingTab=migrated;
              return sendTabSelection(migrated,fresh);
            }
            // Persist the second, explicit server comparison before its CAS. If the
            // browser closes before readback, the same exact pair may safely resume.
            const selected={...p,explicit:true,allowBase:false,lastRejected:clone(fresh.save),
              rejected:[...p.rejected.filter(v=>!equal(v,fresh.save)),clone(fresh.save)]};
            pendingTab=selected;
            return sendTabSelection(selected,fresh);
          });
        }
        if(result?.ok){if(G.Game?.state==='ui'&&G.UI.isOpen('scr-menu'))G.MenuUI.open();return true;}
        if(result?.reason==='changed'){
          failedRev=current.rev;failedProgress=clone(current.save);failedChosen=clone(p.chosen);
          if(G.DB.foreign||G.DB.heldTab){issueTabError('changed');return false;}
          // Re-read if the server genuinely changed. If local progress changed, the
          // next iteration strips eligibility and compares fresh copies.
          G.UI.toast(G.L('halo.save.conflictChanged'),4500);
          continue;
        }
        issueTabError(result?.reason||'storage');return false;
      }
    })();
    reconciling=task;
    try{return await task;}finally{reconciling=null;}
  }
  async function tabResolved(result){
    if(!scope||!result?.chosen)return false;
    const before=pendingTab;
    const base=before?.scope===scope?before.base:(scoped(remote)?clone(remote):null);
    const rejected=before?.scope===scope?[...before.rejected]:[];
    if(result.explicit&&result.rejected&&!rejected.some(v=>equal(v,result.rejected)))rejected.push(clone(result.rejected));
    pendingTab={scope,chosen:clone(result.chosen),rejected,lastRejected:result.explicit?clone(result.rejected):null,explicit:!!result.explicit,base,allowBase:true,binding:G.DB.snapshotGuard()};
    tabConflictPending();
    if(!persistTab(pendingTab)){issueTabError('storage');return false;}
    if(G.DB.foreign||G.DB.heldTab)return false;
    return reconcileTab();
  }
  async function resumeTabResolution(){
    if(!scope||!tabBlock||!pendingTab||G.DB.foreign||G.DB.heldTab||G.Game?.state!=='ui')return false;
    return reconcileTab();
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
      if(tabBlock){
        if(G.DB.foreign||G.DB.heldTab){G.Cloud.atMenu();return;}
        if(pendingTab){await reconcileTab();return;}
        // Storage/settlement was refused: preserve the existing copy and require a
        // normal retry/reload rather than replacing it with an unrelated cloud save.
        issueTabError('storage');return;
      }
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
        const migrationMismatch=!!remote.save?.armoryMigration&&!!cached&&remote.save.created===cached.created&&(!G.ArmoryEconomy.sameReceipt(remote.save,cached)||G.ArmoryEconomy.hasLab(cached));
        if(migrationMismatch)localStorage.setItem('halo.pristine.account.backup.'+scope+'.armory-v1',JSON.stringify(cached));
        const pending=!migrationMismatch&&!!cached&&!!meta&&cached.updated!==meta.ack&&!same;
        ack=remote.save?.updated??null;
        const records=journals();
        const ordered=records?.filter(x=>!remote.save?.armoryMigration||x.v.chosen.created!==remote.save.created||G.ArmoryEconomy.sameReceipt(remote.save,x.v.chosen)).slice().sort((a,b)=>(b.v.at||0)-(a.v.at||0))||[];
        // Prefer the exact matching cached selection, or the prior journal belonging
        // to this same tab. A distinct journal from a stale tab never silently replaces
        // a different current cache.
        const saved=ordered.find(x=>x.key===journalKey()&&equal(x.v.chosen,cached))||
          ordered.find(x=>equal(x.v.chosen,cached))||ordered.find(x=>x.key===journalKey())||
          (!cached?ordered[0]:null);
        const canResume=!migrationMismatch&&(!!saved||records===null);
        G.DB.playHaloAccount(scope,!cached&&saved?saved.v.chosen:remote.save,!!cached&&(pending||canResume));
        visible('halo-signout',true);logout.textContent='Sign out';logout.title='Sign out of Google';
        if(canResume){
          tabConflictPending();
          if(saved){
            const v=saved.v,current=G.DB.save,matching=equal(current,v.chosen);
            if(!matching&&!G.DB.backupTabChoice(v.chosen))issueTabError('storage');
            else{
              pendingTab={scope,chosen:clone(current),rejected:matching?v.rejected:[],lastRejected:matching?v.lastRejected:null,
                explicit:matching&&v.explicit===true,allowBase:matching&&v.allowBase===true,base:matching?v.base:null,binding:G.DB.snapshotGuard()};
              if(!persistTab(pendingTab))issueTabError('storage');
            }
          }else issueTabError('storage');
        }else if(pending && meta.rev!==remote.rev){
          dirty=true;warn('Progress changed on another device. Load the cloud copy to continue.',true);
        }else{
          if(pending){ack=meta.ack;dirty=true;}
          remember();status(pending?'Signed in · save pending':'Signed in · progress synced');
        }
        G.DB.onCommit(schedule);
        G.DB.onForeign(tabConflictPending);
        addEventListener('online',()=>{if(tabBlock&&pendingTab)resumeTabResolution();else if(dirty&&!blocked)flush();});
        // Best effort only; pending progress remains in the account-scoped browser cache.
        addEventListener('pagehide',()=>{if(!scope||blocked||G.DB.foreign||G.DB.heldTab||!dirty||pushing)return;const snap=G.DB.storedCopy;if(!snap||G.DB.foreign||snap.updated!==G.DB.save?.updated)return;delete snap.base;const body=JSON.stringify({rev,save:snap});if(new Blob([body]).size<60000)fetch('/api/save',{method:'PUT',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json','X-Halo-Account':scope,'X-Halo-Armory-Version':'1','X-Halo-Copy-Version':'1','X-Halo-Roster-Version':'1'},body}).catch(()=>{});});
        if(dirty&&!blocked)schedule();
        return;
      }
      if(remote?.signedIn!==false)throw Error('unavailable');
    }catch(e){if(scope)throw e;scope=null;}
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
  return {init,canPlay:()=>!blocked,flush,paintLogin,tabConflictPending,tabResolved,resumeTabResolution,get signedIn(){return !!scope;},get accountScope(){return scope;},get available(){return available;},get forceLogin(){return forceLogin;},get statusText(){return lastStatus;}};
})();
