(()=>{"use strict";
const W=1080,H=1920,$=s=>document.querySelector(s);
const stage=$("#stage"),board=$("#board"),page=$("#page"),rtop=$("#rtop"),rleft=$("#rleft"),badge=$("#badge");
const dock=$("#dock"),dkName=$("#dk-name"),dkSeekRow=$("#dk-seek-row"),dkSeek=$("#dk-seek"),dkTime=$("#dk-time"),dkMixRow=$("#dk-mix-row"),dkBlend=$("#dk-blend"),dkOpa=$("#dk-opa"),dkOpaVal=$("#dk-opa-val"),dkImgRow=$("#dk-img-row"),dkSize=$("#dk-size"),dkCtlRow=$("#dk-ctl-row"),dkVol=$("#dk-vol"),pill=$("#pill"),fab=$("#fab"),sheet=$("#sheet"),scrim=$("#scrim"),count=$("#count"),notice=$("#notice"),fbar=$("#fbar"),ftime=$("#ftime"),fexit=$("#fexit");
const I={play:'<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><path d="M8 5.1v13.8a1 1 0 0 0 1.5.8l11-6.9a1 1 0 0 0 0-1.7l-11-6.9A1 1 0 0 0 8 5.1z"/></svg>',
pause:'<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
snd:'<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/></svg>',
mute:'<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
eye:'<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
eyeoff:'<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-2.6 3.2M6.6 6.6C4.4 8.1 3 12 3 12s4 6 9 6a8.7 8.7 0 0 0 4.3-1.1"/></svg>',
loop:'<svg viewBox="0 0 24 24"><path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/></svg>',
del:'<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>'};
let S=1,items=[],sel=null,maxZ=1;
const els=new Map(),urls=new Map(),blobs=new Map(),buffers=new Map(),vidAudio=new Map();

// ---------- Shared Web Audio Mixer (iOS Safari simultaneous playback) ----------
let actx=null;
function ensureAudioCtx(){
  if(!actx){const AC=window.AudioContext||window.webkitAudioContext;if(AC)actx=new AC()}
  if(actx&&actx.state==="suspended")actx.resume().catch(()=>{});
  return actx;
}
addEventListener("pointerdown",()=>{if(actx&&actx.state==="suspended")actx.resume().catch(()=>{})},{passive:true});

function decodeFor(m){
  if(buffers.has(m.id))return buffers.get(m.id);
  const blob=blobs.get(m.id),ctx=ensureAudioCtx();
  if(!blob||!ctx)return Promise.resolve(null);
  const p=blob.arrayBuffer().then(ab=>new Promise(res=>{
    try{
      const r=ctx.decodeAudioData(ab.slice(0),buf=>res(buf),()=>res(null));
      if(r&&typeof r.then==="function")r.then(res,()=>res(null));
    }catch(_){res(null)}
  })).catch(()=>null);
  buffers.set(m.id,p);
  return p;
}

function stopVidAudio(m){
  const va=vidAudio.get(m.id);
  if(!va)return;
  try{va.src.onended=null;va.src.stop()}catch(_){}
  try{va.src.disconnect();va.gain.disconnect()}catch(_){}
  vidAudio.delete(m.id);
}

function syncVidAudioGain(m){
  const va=vidAudio.get(m.id);
  if(va)va.gain.gain.value=m.muted?0:m.volume;
}

function startVidAudio(m,notify){
  if(m.muted||!playing(m)){stopVidAudio(m);return}
  const ctx=ensureAudioCtx();if(!ctx)return;
  decodeFor(m).then(buf=>{
    if(!buf){
      if(notify)note("Audio vidéo non disponible sur cet appareil (vidéo lue sans son).");
      return;
    }
    if(m.muted||!playing(m))return;
    const v=mediaOf(m);if(!v)return;
    stopVidAudio(m);
    const src=ctx.createBufferSource();
    src.buffer=buf;
    src.loop=!!m.loop;
    const gain=ctx.createGain();
    gain.gain.value=m.muted?0:m.volume;
    src.connect(gain);gain.connect(ctx.destination);
    const off=buf.duration>0?(Math.max(0,v.currentTime)%buf.duration):0;
    vidAudio.set(m.id,{src,gain});
    src.onended=()=>{const cur=vidAudio.get(m.id);if(cur&&cur.src===src)vidAudio.delete(m.id)};
    try{src.start(0,off)}catch(_){vidAudio.delete(m.id)}
  });
}

function createAudioTrack(m,url){
  const tr={
    isWebAudio:true,buf:null,src:null,gain:null,fallback:null,
    _playing:false,_offset:0,_startedAt:0,
    get paused(){return this.fallback?this.fallback.paused:!this._playing},
    get ended(){return this.fallback?this.fallback.ended:false},
    get duration(){
      if(this.buf)return this.buf.duration;
      if(this.fallback&&isFinite(this.fallback.duration))return this.fallback.duration;
      return 0;
    },
    get currentTime(){
      if(this.fallback)return this.fallback.currentTime;
      if(this._playing&&this.buf&&actx){
        const t=this._offset+(actx.currentTime-this._startedAt);
        return m.loop&&this.buf.duration>0?(t%this.buf.duration):Math.min(this.buf.duration,t);
      }
      return this._offset;
    },
    set currentTime(val){
      const d=this.duration;
      const next=Math.max(0,d?Math.min(d,val):val);
      if(this.fallback){this.fallback.currentTime=next;return}
      this._offset=next;
      if(this._playing&&this.buf)this._startNode(this.buf);
    },
    _stopNode(){
      if(this.src){
        try{this.src.onended=null;this.src.stop()}catch(_){}
        try{this.src.disconnect()}catch(_){}
        this.src=null;
      }
      if(this.gain){try{this.gain.disconnect()}catch(_){}this.gain=null}
    },
    _startNode(buf){
      const ctx=ensureAudioCtx();if(!ctx)return;
      this._stopNode();
      const src=ctx.createBufferSource();
      src.buffer=buf;
      src.loop=!!m.loop;
      const gain=ctx.createGain();
      gain.gain.value=m.muted?0:m.volume;
      src.connect(gain);gain.connect(ctx.destination);
      const off=buf.duration>0?(this._offset%buf.duration):0;
      this._offset=off;
      this._startedAt=ctx.currentTime;
      this.src=src;this.gain=gain;
      src.onended=()=>{
        if(this.src===src&&!m.loop&&this._playing){
          this._playing=false;this.src=null;this._offset=0;refresh();
        }
      };
      try{src.start(0,off)}catch(_){this._playing=false;this.src=null}
    },
    play(){
      ensureAudioCtx();
      if(this.fallback){
        this.fallback.loop=!!m.loop;this.fallback.muted=!!m.muted;this.fallback.volume=m.volume;
        const p=this.fallback.play();refresh();return p;
      }
      this._playing=true;
      refresh();
      if(this.buf){this._startNode(this.buf);return Promise.resolve()}
      return decodeFor(m).then(buf=>{
        if(!this._playing)return;
        if(buf){this.buf=buf;this._startNode(buf);syncSeek()}
        else{
          const a=new Audio(url);
          a.preload="auto";a.loop=!!m.loop;a.muted=!!m.muted;a.volume=m.volume;
          hookAudioFallback(a);
          this.fallback=a;
          this._playing=false;
          a.play().catch(()=>{});
          refresh();
        }
      });
    },
    pause(){
      if(this.fallback){this.fallback.pause();refresh();return}
      if(this._playing){this._offset=this.currentTime;this._playing=false}
      this._stopNode();
      refresh();
    },
    syncGain(){
      if(this.gain)this.gain.gain.value=m.muted?0:m.volume;
      if(this.fallback){this.fallback.muted=!!m.muted;this.fallback.volume=m.volume}
    },
    syncLoop(){
      if(this.src)this.src.loop=!!m.loop;
      if(this.fallback)this.fallback.loop=!!m.loop;
    },
    destroy(){
      this._playing=false;this._stopNode();
      if(this.fallback){this.fallback.pause();this.fallback.removeAttribute("src");this.fallback.load&&this.fallback.load();this.fallback=null}
    }
  };
  return tr;
}

function hookAudioFallback(a){
  a.addEventListener("play",refresh);a.addEventListener("pause",refresh);a.addEventListener("ended",refresh);
  a.addEventListener("timeupdate",syncSeek);a.addEventListener("loadedmetadata",syncSeek);
}

setInterval(()=>{if(sel&&sel.type==="audio"&&playing(sel))syncSeek()},200);

// ---------- IndexedDB ----------
let dbp;function db(){return dbp||(dbp=new Promise((res,rej)=>{const r=indexedDB.open("dreamboard",1);r.onupgradeneeded=()=>{r.result.createObjectStore("files");r.result.createObjectStore("items",{keyPath:"id"})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}))}
async function tx(store,mode,fn){const d=await db();return new Promise((res,rej)=>{const t=d.transaction(store,mode),s=t.objectStore(store);const r=fn(s);t.oncomplete=()=>res(r&&r.result);t.onerror=t.onabort=()=>rej(t.error)})}
function saveSoon(m){clearTimeout(m._t);m._t=setTimeout(()=>{const o={...m};delete o._t;tx("items","readwrite",s=>s.put(o)).catch(err)},250)}
function err(e){console.warn(e);note(e&&e.name==="QuotaExceededError"?"Espace de stockage plein : supprimez un fichier puis réessayez.":"Impossible d'enregistrer ce fichier.")}
function note(t){notice.textContent=t;notice.hidden=false;clearTimeout(note.t);note.t=setTimeout(()=>notice.hidden=true,5000)}

// ---------- Layout / rulers ----------
function layout(){const vw=innerWidth,vh=innerHeight,mT=34,mL=44,mR=20,mB=vw<700?92:60;
 S=Math.min((vw-mL-mR)/W,(vh-mT-mB)/H);const pw=W*S,ph=H*S;
 const left=Math.round(mL+(vw-mL-mR-pw)/2),top=Math.round(mT+(vh-mT-mB-ph)/2);
 Object.assign(board.style,{left:left+"px",top:top+"px",width:pw+"px",height:ph+"px"});
 Object.assign(page.style,{left:0,top:0,width:pw+"px",height:ph+"px"});
 Object.assign(rtop.style,{left:0,top:"-26px",width:pw+"px",height:"22px"});
 Object.assign(rleft.style,{left:"-40px",top:0,width:"36px",height:ph+"px"});
 Object.assign(badge.style,{top:(ph+10)+"px"});
 let t="";for(let x=0;x<=W;x+=54){const big=x%270===0;t+='<i style="left:'+(x*S)+'px;bottom:0;width:1px;height:'+(big?7:3)+'px"></i>';}
 t+='<b style="left:0;top:0">0</b><b class="dim" style="left:50%;top:0;transform:translateX(-50%)">1080 px</b><b style="right:0;top:0">1080</b>';rtop.innerHTML=t;
 t="";for(let y=0;y<=H;y+=96){const big=y%480===0;t+='<i style="top:'+(y*S)+'px;right:0;height:1px;width:'+(big?7:3)+'px"></i>';}
 t+='<b style="right:10px;top:-2px">0</b><b style="right:10px;bottom:-4px">1920</b><b class="dim" style="left:2px;top:50%;transform:translate(-20%,-50%) rotate(-90deg)">1920 px</b>';
 for(const y of [480,1440])t+='<b style="right:10px;top:'+(y*S-5)+'px">'+y+'</b>';rleft.innerHTML=t;
 items.forEach(place);placeTools();}
addEventListener("resize",layout);
function place(m){const e=els.get(m.id);if(!e||m.type==="audio")return;Object.assign(e.style,{left:m.x*S+"px",top:m.y*S+"px",width:m.w*S+"px",height:m.h*S+"px",zIndex:m.z,display:m.visible?"":"none",opacity:m.opacity!=null?m.opacity:1,mixBlendMode:m.blend?"multiply":"normal"})}

// ---------- Items ----------
function mediaOf(m){const e=els.get(m.id);return m.type==="audio"?e:e&&e.querySelector("video")}
function build(m,blob){
  const u=URL.createObjectURL(blob);urls.set(m.id,u);blobs.set(m.id,blob);
  if(m.type==="audio"){els.set(m.id,createAudioTrack(m,u));return}
  const e=document.createElement("div");e.className="it";e.dataset.id=m.id;
  if(m.type==="image"){const i=new Image();i.src=u;i.alt="";i.draggable=false;e.appendChild(i)}
  else{
    const v=document.createElement("video");
    v.src=u;
    // ALWAYS keep DOM <video> muted + playsinline so iOS Safari allows unlimited simultaneous videos
    v.muted=true;v.defaultMuted=true;v.setAttribute("muted","");
    v.playsInline=true;v.setAttribute("playsinline","");v.setAttribute("webkit-playsinline","");
    v.preload="metadata";v.loop=!!m.loop;
    e.appendChild(v);hookVideo(v,m);
    const p=document.createElement("button");p.className="pl";p.innerHTML=I.play;p.setAttribute("aria-label","Lire");
    p.addEventListener("pointerdown",ev=>ev.stopPropagation());
    p.addEventListener("click",ev=>{ev.stopPropagation();toggle(m)});
    e.appendChild(p);
  }
  for(const c of["nw","ne","sw","se"]){const h=document.createElement("div");h.className="h "+c;h.dataset.c=c;e.appendChild(h)}
  e.addEventListener("pointerdown",ev=>itemDown(ev,m));page.appendChild(e);els.set(m.id,e);place(m);
}
function hookVideo(v,m){
  let lastT=0;
  v.addEventListener("play",()=>{if(!m.muted)startVidAudio(m,false);refresh()});
  v.addEventListener("pause",()=>{stopVidAudio(m);refresh()});
  v.addEventListener("ended",()=>{stopVidAudio(m);refresh()});
  v.addEventListener("seeked",()=>{if(playing(m)&&!m.muted)startVidAudio(m,false);syncSeek()});
  v.addEventListener("loadedmetadata",syncSeek);
  v.addEventListener("timeupdate",()=>{
    if(lastT>v.currentTime+0.5&&playing(m)&&!m.muted)startVidAudio(m,false);
    lastT=v.currentTime;
    syncSeek();
  });
}
function playing(m){const x=mediaOf(m);return !!x&&!x.paused&&!x.ended}
function play(m){
  ensureAudioCtx();
  const x=mediaOf(m);if(!x)return;
  if(m.type==="video"){
    x.muted=true;x.defaultMuted=true;
    const p=x.play();
    if(p&&p.catch)p.catch(e=>console.warn(e));
    if(!m.muted)startVidAudio(m,false);
  }else{
    x.play();
  }
}
function toggle(m){const x=mediaOf(m);if(!x)return;x.paused?play(m):x.pause()}
async function addFiles(files,type){let n=items.length;
 for(const f of files){const id=Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  const m={id,type,name:f.name||type,x:0,y:0,w:0,h:0,z:++maxZ,visible:true,loop:true,muted:false,volume:1,opacity:1,blend:false,created:Date.now()};
  if(type!=="audio"){const ar=await aspect(f,type);m.w=Math.round(W*0.6);m.h=Math.round(m.w/ar);if(m.h>H*0.6){m.h=Math.round(H*0.6);m.w=Math.round(m.h*ar)}
   const k=n%5;m.x=Math.round((W-m.w)/2+(k-2)*40);m.y=Math.round((H-m.h)/2+(k-2)*60);n++;if(type==="video")m.muted=true}
  try{await tx("files","readwrite",s=>s.put(f,id));await tx("items","readwrite",s=>s.put(m))}catch(e){err(e);continue}
  items.push(m);build(m,f);if(type!=="audio")select(m)}
 refresh()}
function aspect(f,type){return new Promise(res=>{const u=URL.createObjectURL(f),done=r=>{URL.revokeObjectURL(u);res(r&&isFinite(r)&&r>0?r:1)};
 if(type==="image"){const i=new Image();i.onload=()=>done(i.naturalWidth/i.naturalHeight);i.onerror=()=>done(1);i.src=u}
 else{const v=document.createElement("video");v.preload="metadata";v.muted=true;v.playsInline=true;v.onloadedmetadata=()=>done(v.videoWidth/v.videoHeight);v.onerror=()=>done(16/9);setTimeout(()=>done(16/9),4000);v.src=u}})}
async function remove(m){
  if(m.type==="video"){
    stopVidAudio(m);
    const v=mediaOf(m);if(v){v.pause();v.removeAttribute("src");v.load&&v.load()}
  }else if(m.type==="audio"){
    const tr=mediaOf(m);if(tr&&tr.destroy)tr.destroy();
  }
  const e=els.get(m.id);if(e&&e.remove)e.remove();
  els.delete(m.id);blobs.delete(m.id);buffers.delete(m.id);
  URL.revokeObjectURL(urls.get(m.id));urls.delete(m.id);
  items=items.filter(i=>i!==m);if(sel===m)select(null);
  try{await tx("files","readwrite",s=>s.delete(m.id));await tx("items","readwrite",s=>s.delete(m.id))}catch(e){console.warn(e)}
  refresh();
}

// ---------- Selection & adaptive dock ----------
let scrubbing=false;
function fmt(s){if(!isFinite(s)||s<0)return"0:00";const m=Math.floor(s/60),sec=Math.floor(s%60);return m+":"+(sec<10?"0":"")+sec}
function select(m){
  if(sel&&sel.type!=="audio"&&els.get(sel.id))els.get(sel.id).classList.remove("sel");
  sel=m&&(m.type==="audio"||m.visible)?m:null;
  if(sel&&sel.type!=="audio"&&els.get(sel.id))els.get(sel.id).classList.add("sel");
  placeTools();
}
function syncSeek(){
  if(!sel||sel.type==="image"||scrubbing)return;
  const x=mediaOf(sel);if(!x)return;
  const d=isFinite(x.duration)&&x.duration>0?x.duration:0;
  const c=isFinite(x.currentTime)?x.currentTime:0;
  dkSeek.value=d?Math.round((c/d)*1000):0;
  dkTime.textContent=fmt(c)+" / "+fmt(d);
}
function placePill(){
  if(!sel||sel.type==="audio"||inFocus){pill.hidden=true;return}
  const e=els.get(sel.id);if(!e){pill.hidden=true;return}
  const r=e.getBoundingClientRect();pill.hidden=false;
  pill.textContent=Math.round(sel.w)+" × "+Math.round(sel.h)+" px · "+Math.round(sel.x)+", "+Math.round(sel.y);
  const pw=pill.offsetWidth;
  pill.style.left=Math.max(6,Math.min(innerWidth-pw-6,r.left+r.width/2-pw/2))+"px";
  let py=r.top-28;if(py<6)py=Math.min(innerHeight-130,r.bottom+8);
  pill.style.top=Math.max(4,py)+"px";
}
function shiftFab(){
  if(dock.hidden||inFocus){
    document.body.classList.remove("has-dock");
    fab.style.bottom="";
  }else{
    document.body.classList.add("has-dock");
    const h=dock.offsetHeight||110;
    fab.style.bottom="calc(env(safe-area-inset-bottom) + "+(h+28)+"px)";
  }
}
function placeTools(){
  if(!sel||inFocus){dock.hidden=pill.hidden=true;shiftFab();return}
  dock.hidden=false;
  const t=sel.type;
  dkName.hidden=t!=="audio";
  if(t==="audio")dkName.textContent=sel.name;
  dkSeekRow.hidden=t==="image";
  dkMixRow.hidden=t==="audio";
  dkImgRow.hidden=t!=="image";
  dkCtlRow.hidden=t==="image";
  if(t!=="audio"){
    const op=Math.round((sel.opacity!=null?sel.opacity:1)*100);
    dkOpa.value=op;
    dkOpaVal.textContent=op+"%";
    dkBlend.classList.toggle("on",!!sel.blend);
  }
  if(t==="image"){
    dkSize.value=Math.max(15,Math.min(150,Math.round(sel.w/W*100)));
  }else{
    const pBtn=dkCtlRow.querySelector('[data-a=play]');
    const mBtn=dkCtlRow.querySelector('[data-a=mute]');
    const lBtn=dkCtlRow.querySelector('[data-a=loop]');
    pBtn.innerHTML=playing(sel)?I.pause:I.play;
    pBtn.classList.toggle("on",playing(sel));
    mBtn.innerHTML=sel.muted?I.mute:I.snd;
    mBtn.classList.toggle("on",!sel.muted);
    lBtn.innerHTML=I.loop;
    lBtn.classList.toggle("on",!!sel.loop);
    dkVol.hidden=t!=="audio";
    if(t==="audio")dkVol.value=Math.round(sel.volume*100);
    dkCtlRow.querySelector('[data-a=front]').hidden=t==="audio";
    dkCtlRow.querySelector('[data-a=hide]').hidden=t==="audio";
    syncSeek();
  }
  shiftFab();
  placePill();
}
function seekBy(m,delta){
  ensureAudioCtx();
  const x=mediaOf(m);if(!x)return;
  const d=isFinite(x.duration)&&x.duration>0?x.duration:0;
  const next=d?Math.max(0,Math.min(d,x.currentTime+delta)):Math.max(0,x.currentTime+delta);
  x.currentTime=next;
  syncSeek();
}
function setMuted(m,muted){
  ensureAudioCtx();
  m.muted=!!muted;
  if(m.type==="video"){
    if(m.muted)stopVidAudio(m);
    else if(playing(m))startVidAudio(m,true);
    else decodeFor(m);
  }else if(m.type==="audio"){
    const tr=mediaOf(m);if(tr)tr.syncGain();
  }
  saveSoon(m);
}
function setVolume(m,vol){
  m.volume=vol;
  if(vol>0&&m.muted)m.muted=false;
  if(m.type==="video"){
    syncVidAudioGain(m);
    if(!m.muted&&playing(m)&&!vidAudio.has(m.id))startVidAudio(m,false);
  }else if(m.type==="audio"){
    const tr=mediaOf(m);if(tr)tr.syncGain();
  }
  saveSoon(m);
}
function setLoop(m,loop){
  m.loop=!!loop;
  if(m.type==="video"){
    const v=mediaOf(m);if(v)v.loop=m.loop;
    const va=vidAudio.get(m.id);if(va)va.src.loop=m.loop;
  }else if(m.type==="audio"){
    const tr=mediaOf(m);if(tr)tr.syncLoop();
  }
  saveSoon(m);
}

dock.addEventListener("pointerdown",e=>e.stopPropagation());
dock.addEventListener("touchstart",e=>e.stopPropagation(),{passive:true});
dkSeek.addEventListener("pointerdown",()=>{scrubbing=true;ensureAudioCtx()});
dkSeek.addEventListener("change",()=>{scrubbing=false});
addEventListener("pointerup",()=>{scrubbing=false});
dkSeek.addEventListener("input",()=>{
  if(!sel||sel.type==="image")return;
  const x=mediaOf(sel);
  if(x&&isFinite(x.duration)&&x.duration>0){
    x.currentTime=(Number(dkSeek.value)/1000)*x.duration;
    dkTime.textContent=fmt(x.currentTime)+" / "+fmt(x.duration);
  }
});
dkOpa.addEventListener("input",()=>{
  if(!sel||sel.type==="audio")return;
  sel.opacity=Number(dkOpa.value)/100;
  dkOpaVal.textContent=dkOpa.value+"%";
  place(sel);saveSoon(sel);
});
dkSize.addEventListener("input",()=>{
  if(!sel||sel.type!=="image")return;
  const ar=sel.w/sel.h,cx=sel.x+sel.w/2,cy=sel.y+sel.h/2;
  sel.w=W*(Number(dkSize.value)/100);sel.h=sel.w/ar;sel.x=cx-sel.w/2;sel.y=cy-sel.h/2;
  place(sel);placePill();saveSoon(sel);
});
dkVol.addEventListener("input",()=>{
  if(!sel||sel.type!=="audio")return;
  setVolume(sel,Number(dkVol.value)/100);
  placeTools();
});
dock.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b||!sel)return;
  const m=sel,a=b.dataset.a;
  if(a==="back")seekBy(m,-5);
  else if(a==="fwd")seekBy(m,5);
  else if(a==="play")toggle(m);
  else if(a==="mute")setMuted(m,!m.muted);
  else if(a==="loop")setLoop(m,!m.loop);
  else if(a==="blend"){m.blend=!m.blend;place(m);saveSoon(m)}
  else if(a==="front"){m.z=++maxZ;place(m);saveSoon(m)}
  else if(a==="hide"){setVisible(m,false)}
  else if(a==="del")remove(m);
  refresh();
});
function setVisible(m,v){m.visible=v;if(!v){const x=mediaOf(m);if(x)x.pause();if(m.type==="video")stopVidAudio(m);if(sel===m)select(null)}place(m);saveSoon(m);refresh()}

// ---------- Pointer: items ----------
let drag=null;
function itemDown(ev,m){if(inFocus||ev.button>0)return;ev.stopPropagation();ev.preventDefault();const c=ev.target.dataset&&ev.target.dataset.c;
 drag={m,c,sx:ev.clientX,sy:ev.clientY,ox:m.x,oy:m.y,ow:m.w,oh:m.h,moved:false,was:sel===m};
 if(sel!==m)select(m);try{ev.currentTarget.setPointerCapture(ev.pointerId)}catch(_){}}
addEventListener("pointermove",ev=>{if(drag){const d=drag,m=d.m,dx=(ev.clientX-d.sx)/S,dy=(ev.clientY-d.sy)/S;if(Math.abs(dx)+Math.abs(dy)>3/S)d.moved=true;
 if(d.c){const ar=d.ow/d.oh,sx=d.c.includes("e")?1:-1,sy=d.c.includes("s")?1:-1;let nw=Math.max(60,d.ow+sx*dx);const nh2=Math.max(60,d.oh+sy*dy);if(Math.abs(sy*dy)>Math.abs(sx*dx))nw=nh2*ar;nw=Math.max(60,Math.min(W*3,nw));const nh=nw/ar;
  m.w=nw;m.h=nh;m.x=d.c.includes("w")?d.ox+d.ow-nw:d.ox;m.y=d.c.includes("n")?d.oy+d.oh-nh:d.oy}
 else{m.x=Math.max(-m.w+40,Math.min(W-40,d.ox+dx));m.y=Math.max(-m.h+40,Math.min(H-40,d.oy+dy))}
 place(m);placeTools();return}
 if(pan){const dx=ev.clientX-pan.sx,dy=ev.clientY-pan.sy,f=d=>Math.sign(d)*42*(1-Math.exp(-Math.abs(d)/140));board.style.transform="translate("+f(dx)+"px,"+f(dy)+"px)";if(Math.abs(dx)+Math.abs(dy)>4)pan.moved=true;placeTools()}});
function up(){if(drag){const d=drag;drag=null;if(d.moved)saveSoon(d.m);else if(d.was&&d.m.type==="video"&&!d.c)toggle(d.m);placeTools()}
 if(pan){const p=pan;pan=null;board.classList.add("back");board.style.transform="";setTimeout(()=>{board.classList.remove("back");placeTools()},560);if(!p.moved)select(null)}}
addEventListener("pointerup",up);addEventListener("pointercancel",up);

// ---------- Elastic canvas ----------
let pan=null;stage.addEventListener("pointerdown",ev=>{if(ev.button>0)return;if(inFocus){pokeFocus();return}board.classList.remove("back");pan={sx:ev.clientX,sy:ev.clientY,moved:false}});

// ---------- Drawer ----------
function openSheet(o){sheet.classList.toggle("open",o);sheet.setAttribute("aria-hidden",!o);scrim.hidden=!o;if(o){select(null);renderLists()}}
fab.addEventListener("click",()=>openSheet(!sheet.classList.contains("open")));scrim.addEventListener("click",()=>openSheet(false));$("#close").addEventListener("click",()=>openSheet(false));
sheet.querySelectorAll("input[type=file]").forEach(i=>i.addEventListener("change",async()=>{const f=[...i.files];i.value="";if(f.length)await addFiles(f,i.dataset.t)}));
$("#all-on").addEventListener("click",()=>{ensureAudioCtx();for(const m of items)if(m.type==="audio"||m.visible)play(m);refresh()});
$("#all-off").addEventListener("click",()=>{for(const m of items){const x=mediaOf(m);if(x)x.pause();if(m.type==="video")stopVidAudio(m)}refresh()});
function btn(html,cls,t,fn){const b=document.createElement("button");b.innerHTML=html;if(cls)b.className=cls;b.title=t;b.setAttribute("aria-label",t);b.addEventListener("click",fn);return b}
function renderLists(){for(const t of["video","image","audio"]){const L=$("#l-"+t);L.innerHTML="";const arr=items.filter(i=>i.type===t);
 if(!arr.length){L.innerHTML='<div class="none">Aucun fichier</div>';continue}
 for(const m of arr){const r=document.createElement("div");r.className="li";
  if(t==="image"){const i=new Image();i.className="th";i.src=urls.get(m.id);r.appendChild(i)}
  const n=document.createElement("div");n.className="nm";n.textContent=m.name;n.title="Sélectionner";n.addEventListener("click",()=>{openSheet(false);if(t!=="audio"&&!m.visible)setVisible(m,true);select(m)});
  const sm=document.createElement("small");sm.textContent=t==="audio"?(playing(m)?"En lecture":"En pause"):(Math.round(m.w)+" × "+Math.round(m.h)+" px"+(m.visible?"":" · masqué"));n.appendChild(sm);r.appendChild(n);
  if(t!=="image")r.appendChild(btn(playing(m)?I.pause:I.play,playing(m)?"on":"",playing(m)?"Pause":"Lecture",()=>{if(t==="video"&&!m.visible)setVisible(m,true);toggle(m);setTimeout(refresh,60)}));
  if(t!=="audio")r.appendChild(btn(m.visible?I.eye:I.eyeoff,m.visible?"on":"",m.visible?"Masquer":"Afficher",()=>setVisible(m,!m.visible)));
  if(t==="video")r.appendChild(btn(m.muted?I.mute:I.snd,m.muted?"":"on",m.muted?"Activer le son":"Couper le son",()=>{setMuted(m,!m.muted);refresh()}));
  if(t!=="image"){r.appendChild(btn(I.loop,m.loop?"on":"","Boucle",()=>{setLoop(m,!m.loop);refresh()}));
   const v=document.createElement("input");v.type="range";v.min=0;v.max=100;v.value=Math.round(m.volume*100);v.title="Volume";v.addEventListener("input",()=>setVolume(m,v.value/100));r.appendChild(v)}
  else{const v=document.createElement("input");v.type="range";v.min=15;v.max=150;v.value=Math.round(m.w/W*100);v.title="Taille";v.addEventListener("input",()=>{const ar=m.w/m.h,cx=m.x+m.w/2,cy=m.y+m.h/2;m.w=W*v.value/100;m.h=m.w/ar;m.x=cx-m.w/2;m.y=cy-m.h/2;place(m);saveSoon(m)});r.appendChild(v)}
  r.appendChild(btn(I.del,"","Supprimer",()=>remove(m)));L.appendChild(r)}}}
function refresh(){const n=items.filter(playing).length;count.textContent=n;count.hidden=!n;
 for(const m of items)if(m.type==="video"){const e=els.get(m.id);if(e){e.classList.toggle("playing",playing(m))}}
 $("#empty").style.display=items.some(i=>i.type!=="audio")?"none":"";placeTools();if(sheet.classList.contains("open"))renderLists()}

// ---------- Mode Focus ----------
let inFocus=false,focusDur=300,focusEnd=0,focusInt=null,focusLitT=null,wakeLock=null;
sheet.querySelectorAll(".f-durs button").forEach(b=>b.addEventListener("click",()=>{
  focusDur=Number(b.dataset.d)||0;
  sheet.querySelectorAll(".f-durs button").forEach(x=>x.classList.toggle("on",x===b));
}));
function pokeFocus(){
  fbar.classList.add("lit");
  clearTimeout(focusLitT);
  focusLitT=setTimeout(()=>fbar.classList.remove("lit"),3200);
}
async function acquireWake(){
  try{if(navigator.wakeLock&&navigator.wakeLock.request)wakeLock=await navigator.wakeLock.request("screen")}catch(_){}
}
function releaseWake(){
  try{if(wakeLock){wakeLock.release().catch(()=>{});wakeLock=null}}catch(_){}
}
document.addEventListener("visibilitychange",()=>{if(inFocus&&document.visibilityState==="visible")acquireWake()});
function tickFocus(){
  const rem=Math.max(0,Math.ceil((focusEnd-Date.now())/1000));
  ftime.textContent=String(Math.floor(rem/60)).padStart(2,"0")+":"+String(rem%60).padStart(2,"0");
  if(rem<=0)exitFocus();
}
function startFocus(){
  ensureAudioCtx();
  inFocus=true;
  select(null);
  openSheet(false);
  for(const m of items)if(m.type==="audio"||m.visible)play(m);
  document.body.classList.add("focus");
  fbar.hidden=false;
  pokeFocus();
  clearInterval(focusInt);
  if(focusDur>0){focusEnd=Date.now()+focusDur*1000;tickFocus();focusInt=setInterval(tickFocus,250)}
  else{focusEnd=0;ftime.textContent="Focus"}
  acquireWake();
  refresh();
}
function exitFocus(){
  if(!inFocus)return;
  inFocus=false;
  clearInterval(focusInt);focusInt=null;
  clearTimeout(focusLitT);focusLitT=null;
  document.body.classList.remove("focus");
  fbar.hidden=true;
  fbar.classList.remove("lit");
  for(const m of items){const x=mediaOf(m);if(x)x.pause();if(m.type==="video")stopVidAudio(m)}
  releaseWake();
  refresh();
}
$("#focus-go").addEventListener("click",startFocus);
fexit.addEventListener("click",ev=>{ev.stopPropagation();exitFocus()});
fbar.addEventListener("pointerdown",ev=>ev.stopPropagation());
addEventListener("keydown",ev=>{if(inFocus&&ev.key==="Escape")pokeFocus()});

// ---------- Boot ----------
(async()=>{layout();try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
 const metas=(await tx("items","readonly",s=>s.getAll()))||[];metas.sort((a,b)=>a.created-b.created);
 for(const m of metas){const b=await tx("files","readonly",s=>s.get(m.id));if(!b)continue;maxZ=Math.max(maxZ,m.z||1);items.push(m);build(m,b)}}
 catch(e){console.warn(e);note("Stockage local indisponible (navigation privée ?).")}refresh()})();
window.__db={get items(){return items},get inFocus(){return inFocus},get actx(){return actx},get vidAudioCount(){return vidAudio.size},mediaOf,play,select,setMuted,startFocus,exitFocus};
})();
