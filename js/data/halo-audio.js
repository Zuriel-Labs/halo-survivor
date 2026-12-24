/* Silent adapter pending authorized sound assets. The native audio controls,
   gestures, settings and trigger contracts stay intact; no WebAudio synth,
   music scores, sounds, recordings or generated PCM are played or embedded. */
G.MUSIC={};
G.BIOME_MUSIC=['field','field','field'];
G.Audio=(()=>{
 const KEY='ps.audio',settings={music:.55,sfx:.7,muted:false};
 try{const raw=JSON.parse(localStorage.getItem(KEY)||'{}');for(const k of ['music','sfx'])if(Number.isFinite(raw[k]))settings[k]=Math.max(0,Math.min(1,raw[k]));settings.muted=raw.muted===true;}catch{}
 let entered=false,requestedTrack=null;const listeners=new Set();
 function save(){try{localStorage.setItem(KEY,JSON.stringify(settings));}catch{}}
 function unlock(e){
  if(!entered&&(e?.isTrusted||navigator.userActivation?.hasBeenActive)){entered=true;for(const fn of [...listeners]){listeners.delete(fn);try{fn();}catch{}}}
 }
 for(const event of ['pointerdown','pointerup','touchend','keydown'])addEventListener(event,unlock,{capture:true});
 return {
  music(name){requestedTrack=name;},menuMusic(){requestedTrack='menu';},sfx(){},chat(){},unlock,
  setVolume(which,v){if(['music','sfx'].includes(which)&&Number.isFinite(v)){settings[which]=Math.max(0,Math.min(1,v));save();}},
  toggleMute(){settings.muted=!settings.muted;save();return settings.muted;},
  canPlay(){return entered;},onPlayable(fn){if(entered){fn();return()=>{};}listeners.add(fn);return()=>listeners.delete(fn);},
  debugSame(){return 0;},debugMeter(){return Promise.resolve(null);},debugStream(){return null;},
  get settings(){return settings;},get running(){return entered;},get track(){return null;},get requestedTrack(){return requestedTrack;},audioAvailable:false
 };
})();
