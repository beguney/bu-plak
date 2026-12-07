'use strict';
{
const VN={crate:'Yan yana',dig:'Kasa',grid:'Izgara',list:'Liste'};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state={recs:[],view:'crate',q:'',genre:'',sort:'artist',list:'raf'};
const urls=new Map(); // record id -> object URL of its stored cover
const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),2600)};
const hash=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))|0;return Math.abs(h)};
const tone=r=>r.color||`hsl(${hash((r.artist||'')+(r.title||''))%360} 45% 38%)`;
const money=n=>n?Number(n).toLocaleString('tr-TR',{maximumFractionDigits:0})+' ₺':'';
const newId=()=>'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const buzz=()=>{try{navigator.vibrate&&navigator.vibrate(8)}catch{}};

/* ---------- storage: IndexedDB on this device ---------- */
let idb;
function openDB(){return new Promise((res,rej)=>{const q=indexedDB.open('plak-rafim',1);q.onupgradeneeded=()=>{const d=q.result;d.createObjectStore('recs',{keyPath:'id'});d.createObjectStore('covers')};q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
function tx(store,mode,fn){return new Promise((res,rej)=>{const t=idb.transaction(store,mode);const s=t.objectStore(store);const out=fn(s);t.oncomplete=()=>res(out&&out.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})}
const allRecs=()=>tx('recs','readonly',s=>s.getAll());
const putRec=r=>tx('recs','readwrite',s=>s.put(r));
const delRec=id=>tx('recs','readwrite',s=>s.delete(id));
const getCover=id=>tx('covers','readonly',s=>s.get(id));
const putCover=(id,b)=>tx('covers','readwrite',s=>s.put(b,id));
const delCover=id=>tx('covers','readwrite',s=>s.delete(id));
async function coverUrl(r){
  if(urls.has(r.id))return urls.get(r.id);
  if(r.hasCover){const b=await getCover(r.id).catch(()=>null);if(b){const u=URL.createObjectURL(b);urls.set(r.id,u);return u}}
  return r.coverUrl&&/^https:\/\//.test(r.coverUrl)?r.coverUrl:'';
}
async function load(){
  state.recs=await allRecs();
  await Promise.all(state.recs.map(coverUrl));
  render();
  setTimeout(()=>fixCovers().catch(()=>{}),2500);
}

/* ---------- rendering ---------- */
const I={
  cam:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.3l1.6-2.2h7.2L17.2 7h2.3A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/><circle cx="12" cy="12.6" r="3.6"/></svg>',
  mag:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/></svg>',
  down:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  crate:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M3 6.5 7 8v11l-4-1.5zM9 7l6-1.5v13L9 20zM17 5.5 21 7v11l-4 1.5z"/></svg>',
  dig:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M7 4.5h10M6 7h12"/><rect x="4.5" y="9.5" width="15" height="10.5" rx="1"/></svg>',
list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="3.5" y="4.5" width="4" height="4" rx=".5"/><rect x="3.5" y="10" width="4" height="4" rx=".5"/><rect x="3.5" y="15.5" width="4" height="4" rx=".5"/><path d="M10.5 6.5h10M10.5 12h10M10.5 17.5h10"/></svg>',
grid:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="4" width="6.5" height="6.5"/><rect x="13.5" y="4" width="6.5" height="6.5"/><rect x="4" y="13.5" width="6.5" height="6.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5"/></svg>',
  moon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  sun:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>'
};
function cover(r,src,cls){
  const u=src||urls.get(r.id)||(r.coverUrl&&/^https:\/\//.test(r.coverUrl)?r.coverUrl:'');
  const c=cls?` ${cls}`:'';
  if(u)return `<div class="cov${c}"><img src="${esc(u)}" alt="" loading="lazy" decoding="async" draggable="false"></div>`;
  const h=hash((r.artist||'')+(r.title||''))%360;
  return `<div class="cov${c}"><div class="gen" style="background:hsl(${h} 22% 28%)"><span>${esc(r.artist)}</span><b>${esc(r.title)}</b></div></div>`;
}
function spineColors(r){
  const m=String(tone(r)).match(/\d+/g);
  if(r.color&&m&&m.length>=3){const [R,G,B]=m.map(Number),L=(R*299+G*587+B*114)/1000;return [r.color,L>150?'rgba(0,0,0,.78)':'rgba(255,255,255,.9)']}
  const h=hash((r.artist||'')+(r.title||''))%360;return [`hsl(${h} 22% 26%)`,'rgba(255,255,255,.9)'];
}
const FAB=(a,b)=>`<div class="fab"><button class="fb solid" ${a}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="8" width="14" height="12" rx="1.5"/><path d="M7 5h10M9 2.5h6"/></svg><span>Koleksiyona ekle</span></button><button class="fb ghost" ${b}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg><span>İstiyorum</span></button></div>`;
const listRecs=()=>cur().filter(r=>(state.list==='want'?!!r.want:!r.want)&&(!state.filt||state.filt.fn(r)));
function filtered(){
  const q=state.q.toLocaleLowerCase('tr');
  const a=listRecs().filter(r=>!q||[r.artist,r.title,r.label,r.catno,r.year,r.genre,r.notes].join(' ').toLocaleLowerCase('tr').includes(q));
  const k=state.sort;
  // artist order ignores a leading "The" (same rule as the letter bar), then albums by year within an artist
  const ak=r=>String(r.artist||'').trim().replace(/^the\s+/i,'');
  return a.sort((x,y)=>k==='added'?(y.added||0)-(x.added||0):k==='year'?(Number(x.year)||9999)-(Number(y.year)||9999):k==='artist'?ak(x).localeCompare(ak(y),'tr',{sensitivity:'base'})||(Number(x.year)||9999)-(Number(y.year)||9999)||String(x.title||'').localeCompare(String(y.title||''),'tr'):String(x[k]||'').localeCompare(String(y[k]||''),'tr'));
}
function chrome(){
  $('#viewBtn').innerHTML=I[state.view]||I.crate;$('#viewBtn').setAttribute('aria-label','Görünüm: '+VN[state.view]+'. Değiştirmek için dokun');
  const dark=isDark();$('#themeBtn').innerHTML=dark?I.sun:I.moon;
  document.querySelectorAll('[data-sort]').forEach(b=>b.setAttribute('aria-checked',b.dataset.sort===state.sort));
}
const letterOf=r=>{const c=String(r.artist||'').trim().replace(/^the\s+/i,'').charAt(0).toLocaleUpperCase('tr');return /\p{L}/u.test(c)?c:'#'};
const abcBar=a=>{if(state.sort!=='artist'||a.length<2)return'';const L=[...new Set(a.map(letterOf))];return`<div class="abc" id="abc">${L.map(l=>`<button type="button" data-l="${esc(l)}">${esc(l)}</button>`).join('')}</div>`};
function abcMark(r){const b=$('#abc');if(!b||!r)return;const l=letterOf(r);b.querySelectorAll('button').forEach(x=>{const on=x.dataset.l===l;if(on!==x.classList.contains('on')){x.classList.toggle('on',on);if(on)b.scrollTo({left:x.offsetLeft-b.clientWidth/2+x.offsetWidth/2,behavior:'smooth'})}})}
document.addEventListener('click',e=>{const x=e.target.closest('#abc [data-l]');if(!x)return;e.stopPropagation();buzz();
  if(state.view==='dig'){const i=dig.recs.findIndex(r=>letterOf(r)===x.dataset.l);if(i>=0)digGo(i)}
  else{const a=filtered(),i=a.findIndex(r=>letterOf(r)===x.dataset.l),c=$('#crate');if(c&&i>=0)centerOn(c.querySelectorAll('.sl')[i],true)}},true);
function render(){
  chrome();navPaint();
  const v=$('#view'),a=filtered(),foot=$('#foot');
  const who=$('#who');who.hidden=!state.friend;if(state.friend)who.innerHTML=`<span>@${esc(state.friend.username)} rafı · ${state.friend.recs.length} plak</span><button type="button" data-act="mine">Rafıma dön</button>`;
  {const L=$('#lists'),all=cur(),nw=all.filter(r=>r.want).length;L.innerHTML=`<button type="button" data-list="raf" aria-pressed="${state.list==='raf'}"><span>Koleksiyon</span><i>${all.length-nw}</i></button><button type="button" data-list="want" aria-pressed="${state.list==='want'}"><span>İstiyorum</span><i>${nw}</i></button>`;L.hidden=!all.length}
  if(state.list==='want'&&!listRecs().length){foot.textContent='';v.innerHTML=state.friend?'<div class="empty"><h2>İstek listesi boş</h2><p>Arkadaşın henüz bir plak istememiş.</p></div>':`<div class="empty"><h2>İstek listen boş</h2><p>Aradığın ama henüz sende olmayan plakları buraya ekle. Arkadaşların da görebilir.</p><button class="pbtn" type="button" data-act="add">${I.plus}Plak ekle</button></div>`;return}
  if(!listRecs().length){
    if(state.friend){foot.textContent='';v.innerHTML='<div class="empty"><h2>Bu raf boş</h2><p>Arkadaşın henüz plak eklememiş.</p></div>';return}
    foot.textContent='';
    v.innerHTML=`<div class="empty"><div class="eart"><div class="vin evin"><div class="vdisc"><div class="vlab"><i class="hole"></i></div></div><div class="sheen"></div></div></div><h2>Rafın boş</h2><p>İlk plağının arka kapağındaki barkodu çek. Kapak, baskı bilgileri ve parçalar kendiliğinden gelsin.</p><button class="pbtn" type="button" data-act="add">${I.plus}Plak ekle</button><button class="tbtn" type="button" data-act="restore">Yedekten geri yükle</button></div>`;
    return;
  }
  if(!a.length){foot.textContent='';v.innerHTML='<div class="empty"><h2>Bulunamadı</h2><p>Başka bir şey aramayı dene.</p></div>';return}
  if(state.view==='dig'){
    const showSec=!state.q&&!state.filt&&state.list==='raf';
    v.classList.toggle('home',showSec);
    const filt=state.filt?`<div class="filt"><span>${esc(state.filt.label)}</span>${state.filt.folder?`<button type="button" class="fe" data-act="editfolder">Düzenle</button>`:''}<button type="button" data-act="unfilt" aria-label="Filtreyi kaldır"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 7l10 10M17 7 7 17"/></svg></button></div>`:'';
    v.innerHTML=filt+abcBar(a)+`<div class="heroc"><div class="dig" id="dig" tabindex="0" aria-label="Plak kasası, kaydırarak karıştır"><div class="dstack">${a.map((r,i)=>`<button class="dr" type="button" data-id="${esc(r.id)}" data-i="${i}" aria-label="${esc(r.artist+', '+r.title)}">${cover(r,'','f')}<i class="dtop"></i><i class="dbk">${cover(r,'','f')}</i></button>`).join('')}</div></div><div class="cap" id="cap"></div></div>${showSec?homeSections():''}`;
    dig.n=a.length;dig.recs=a;dig.c=Math.min(dig.c||0,a.length-1);dig.last=-1;digPaint(true);digBind();return;
  }
  if(state.view==='crate'){
    const showSec=!state.q&&!state.filt&&state.list==='raf';
    v.classList.toggle('home',showSec);
    v.innerHTML=(state.filt?`<div class="filt"><span>${esc(state.filt.label)}</span>${state.filt.folder?`<button type="button" class="fe" data-act="editfolder">Düzenle</button>`:''}<button type="button" data-act="unfilt" aria-label="Filtreyi kaldır"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 7l10 10M17 7 7 17"/></svg></button></div>`:'')+abcBar(a)+`<div class="heroc"><div class="crate" id="crate" tabindex="0" aria-label="Plak kasası"><i class="pad"></i>${a.map((r,i)=>{const [b,c]=spineColors(r);const sp=`<span><b>${esc(r.artist)}</b>  ·  ${esc(r.title)}</span>${r.catno?`<em>${esc(r.catno)}</em>`:''}`;const L='';return `<button class="sl" type="button" data-id="${esc(r.id)}" aria-label="${esc(r.artist+', '+r.title)}" style="--spb:${esc(b)};--spc:${esc(c)}">${L?`<i class="sll">${L}</i>`:''}<div class="box">${L?`<i class="sll2 l">${L}</i><i class="sll2 r">${L}</i>`:''}${cover(r,'','f')}<div class="bk"></div><div class="sp l">${sp}</div><div class="sp r">${sp}</div><div class="ed t"></div><div class="ed b"></div></div></button>`}).join('')}<i class="pad"></i><div class="floor"></div></div><div class="cap" id="cap"></div></div>${showSec?homeSections():''}`;
    lastOn=null;
    {const c=$('#crate');let st,touching=false;
     const snap=()=>{clearTimeout(st);st=setTimeout(()=>{if(touching)return;const on=c.querySelector('.sl.on');if(on&&Math.abs(on.offsetLeft+on.offsetWidth/2-c.clientWidth/2-c.scrollLeft)>1)centerOn(on,true)},130)};
     c.addEventListener('scroll',()=>{qTilt();snap()},{passive:true});
     c.addEventListener('touchstart',()=>{touching=true;clearTimeout(st)},{passive:true});
     c.addEventListener('touchend',()=>{touching=false;snap()},{passive:true});}
    // open in the middle of the collection (or where the user left it), not at the first record
    {const c=$('#crate'),key=[state.list,state.q,state.filt&&state.filt.label,state.sort].join('|');
     const sl=c?[...c.querySelectorAll('.sl')]:[];
     if(sl.length>2){const back=crateAt.key===key&&sl.find(x=>x.dataset.id===crateAt.id);centerOn(back||sl[Math.floor(sl.length/2)],false)}
     if(c)c.addEventListener('scroll',()=>{const on=c.querySelector('.sl.on');if(on)crateAt={key,id:on.dataset.id}},{passive:true})}
    requestAnimationFrame(tilt);
  }else{
    foot.textContent=`${a.length} plak`;v.classList.remove('home');
    v.innerHTML=(state.filt?`<div class="filt"><span>${esc(state.filt.label)}</span>${state.filt.folder?`<button type="button" class="fe" data-act="editfolder">Düzenle</button>`:''}<button type="button" data-act="unfilt" aria-label="Filtreyi kaldır"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 7l10 10M17 7 7 17"/></svg></button></div>`:'')+(state.view==='list'?`<div class="lvw">${a.map((r,i)=>(state.sort==='artist'&&(i===0||letterOf(a[i-1])!==letterOf(r))?`<h5 class="lvh">${esc(letterOf(r))}</h5>`:'')+`<button class="lvi" type="button" data-id="${esc(r.id)}">${cover(r)}<span class="lvt"><b>${esc(r.title)}</b><span>${esc(r.artist)}${r.year?' · '+esc(r.year):''}</span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m10 7 5 5-5 5"/></svg></button>`).join('')}</div>`:`<div class="grid">${a.map(r=>`<button class="gi" type="button" data-id="${esc(r.id)}">${cover(r)}<b>${esc(r.title)}</b><span>${esc(r.artist)}</span></button>`).join('')}</div>`);
  }
}
/* ---------- crate digging: records stand in a bin, you see their top edges and flip through ---------- */
let crateAt={};
const dig={c:0,n:0,recs:[],last:-1,raf:0,anim:0};
function digPaint(force){
  const D=$('#dig');if(!D)return;const els=D.querySelectorAll('.dr'),c=dig.c,H=D.clientHeight||300;
  els.forEach((el,i)=>{
    const d=i-c;let t,o=1,z=500-Math.round(Math.abs(d)*10);
    if(d>9||d<-7){if(el._h)return;el._h=1;el.style.visibility='hidden';return}
    if(el._h){el._h=0;el.style.visibility=''}
    const P=(y,zz,r)=>`perspective(900px) translate3d(0,${(y*H).toFixed(1)}px,${(zz*H).toFixed(1)}px) rotateX(${r.toFixed(2)}deg)`;
    const back=e=>[-0.085-e*0.028,-0.03-e*0.05,-4],F=[-0.1,0.04,12];
    let sh=0,flat=false;
    if(d<=0){const k=Math.min(1,-d),e=k*k*(3-2*k),j=Math.max(0,-d-1);
      // tips toward you and lies flat on the floor in front of the bin; older ones stay underneath
      const E=(e*H*0.45).toFixed(1);// lift the eye so the floor is seen from above
      t=`translateY(${-E}px) perspective(900px) translateY(${E}px) translate3d(0,${((F[0]+j*0.004)*H).toFixed(1)}px,${((F[1]+e*0.02)*H).toFixed(1)}px) rotateX(${(F[2]+(-90-F[2])*e).toFixed(2)}deg)`;z=700-Math.round(j*10);flat=k>.55;sh=j?Math.min(.35,j*.08):0}
    else if(d<1){const B=back(1);t=P(F[0]+(B[0]-F[0])*d,F[1]+(B[1]-F[1])*d,F[2]+(B[2]-F[2])*d);sh=d*.1}
    else{const B=back(d);t=P(B[0],B[1],B[2]);sh=Math.min(.5,.1+(d-1)*.07)}
    el.style.setProperty('--sh',sh.toFixed(2));el.classList.toggle('flat',flat);
    el.style.transform=t;el.style.opacity=o;el.style.zIndex=z;
  });
  const cur=Math.max(0,Math.min(dig.n-1,Math.round(c)));
  if(cur!==dig.last||force){if(dig.last>=0&&cur!==dig.last)buzz();dig.last=cur;const r=dig.recs[cur];
    els.forEach((el,i)=>el.classList.toggle('on',i===cur));
    abcMark(r);if(r){$('#cap').innerHTML=`<b>${esc(r.title)}</b><span>${esc(r.artist)}${r.year?' · '+esc(r.year):''}</span>`;$('#foot').textContent=`${cur+1} / ${dig.n}`}}
}
function digQ(){if(!dig.raf)dig.raf=requestAnimationFrame(()=>{dig.raf=0;digPaint()})}
function digGo(to){
  to=Math.max(0,Math.min(dig.n-1,to));cancelAnimationFrame(dig.anim);const from=dig.c,t0=performance.now(),dur=Math.min(520,240+Math.abs(to-from)*60);
  const f=now=>{const p=Math.min(1,(now-t0)/dur),e=1-Math.pow(1-p,3);dig.c=from+(to-from)*e;digPaint();if(p<1)dig.anim=requestAnimationFrame(f)};dig.anim=requestAnimationFrame(f);
}
function digBind(){
  const D=$('#dig');if(!D||D._b)return;D._b=1;
  let sy=0,sx=0,sc=0,st=0,drag=false,moved=false,vel=0,ly=0,lt=0;
  D.addEventListener('pointerdown',e=>{cancelAnimationFrame(dig.anim);drag=true;moved=false;sy=ly=e.clientY;sx=e.clientX;sc=dig.c;st=lt=performance.now();vel=0});
  D.addEventListener('pointermove',e=>{if(!drag)return;const dy=e.clientY-sy,dx=sx-e.clientX;if(!moved&&Math.abs(dy)<6&&Math.abs(dx)<6)return;if(!moved){moved=true;try{D.setPointerCapture(e.pointerId)}catch{}}
    const d=Math.abs(dy)>=Math.abs(dx)?dy:dx;const now=performance.now();vel=(e.clientY-ly)/Math.max(1,now-lt);ly=e.clientY;lt=now;
    // one record per swipe: the finger can move the stack at most one record either way
    const b=Math.round(sc);dig.c=Math.max(-.3,Math.min(dig.n-.7,Math.max(b-1,Math.min(b+1,sc+d/(D.clientHeight*.5)))));digQ()});
  const up=e=>{if(!drag)return;drag=false;if(!moved)return;const b=Math.round(sc),off=dig.c-b,dir=Math.abs(off)>.22?Math.sign(off):Math.abs(vel)>.45?Math.sign(vel):0;digGo(b+dir)};
  D.addEventListener('pointerup',up);D.addEventListener('pointercancel',up);
  D.addEventListener('click',e=>{if(moved){e.stopPropagation();e.preventDefault();moved=false;return}const b=e.target.closest('.dr');if(!b)return;const i=+b.dataset.i;if(i!==Math.round(dig.c)){e.stopPropagation();e.preventDefault();digGo(i)}},true);
  D.addEventListener('wheel',e=>{e.preventDefault();cancelAnimationFrame(dig.anim);if(D._wl)return;D._wl=1;setTimeout(()=>D._wl=0,380);digGo(Math.round(dig.c)+Math.sign(e.deltaY))},{passive:false});
}
let lastOn=null,tiltQ=0,geo=null;
addEventListener('resize',()=>{geo=null;qTilt()});addEventListener('orientationchange',()=>setTimeout(()=>{geo=null;qTilt()},300));
function qTilt(){if(!tiltQ)tiltQ=requestAnimationFrame(()=>{tiltQ=0;tilt()})}
function tilt(){
  const c=$('#crate');if(!c)return;
  const items=c.querySelectorAll('.sl');
  // read layout once (positions don't change while scrolling), then only write
  const w0=items[0]?items[0].offsetWidth:0;
  if(!geo||geo.c!==c||geo.n!==items.length||geo.cw!==c.clientWidth||geo.w0!==w0){geo={c,n:items.length,cw:c.clientWidth,w0,p:[...items].map(s=>[s.offsetLeft,s.offsetWidth]),last:[]}}
  const mid=c.scrollLeft+geo.cw/2;let best=null,bd=1e9;
  items.forEach((s,i)=>{
    const [l,w]=geo.p[i],gap=w*.16,d=(l+w/2-mid)/gap,ad=Math.abs(d);
    if(ad<bd){bd=ad;best=s}
    const k=Math.min(1,ad),sg=Math.sign(d);
    const t=ad>14?(sg>0?'far+':'far-'):`translateX(${(sg*k*w*.5).toFixed(1)}px) translateZ(${(20-k*110-Math.min(ad,10)*4).toFixed(1)}px) rotateY(${(-sg*k*78).toFixed(2)}deg)`;
    if(geo.last[i]===t)return;geo.last[i]=t;
    s.style.transform=t.startsWith('far')?`translateX(${(t[3]==='+'?1:-1)*w*.5}px) translateZ(-130px) rotateY(${t[3]==='+'?-78:78}deg)`:t;
    s.style.zIndex=1000-Math.round(Math.min(ad,400)*2);
  });
  if(best!==lastOn){if(lastOn)lastOn.classList.remove('on');best&&best.classList.add('on')}
  if(best&&best!==lastOn){if(lastOn)buzz();lastOn=best;
    const r=cur().find(x=>x.id===best.dataset.id);abcMark(r);
    if(r){$('#cap').innerHTML=`<b>${esc(r.title)}</b><span>${esc(r.artist)}${r.year?' · '+esc(r.year):''}</span>`;
      const all=[...items];$('#foot').textContent=`${all.indexOf(best)+1} / ${all.length}`}
  }
}
/* the record the shelf is showing now, and bring the shelf to a record (after a re-sort, or after swiping to another record in its detail) */
function shelfId(){if(state.view==='dig')return dig.recs[Math.round(dig.c)]?.id||null;if(state.view==='crate')return $('#crate .sl.on')?.dataset.id||null;return null}
function shelfTo(id,smooth){if(!id)return;
  if(state.view==='dig'){const i=dig.recs.findIndex(r=>r.id===id);if(i<0)return;if(smooth)digGo(i);else{cancelAnimationFrame(dig.anim);dig.c=i;digPaint(true)}return}
  const el=document.querySelector(`#view [data-id="${CSS.escape(id)}"]`);if(!el)return;
  if(state.view==='crate'){centerOn(el,smooth);return}
  el.scrollIntoView({block:'nearest',behavior:smooth?'smooth':'auto'})}
function centerOn(s,smooth){const c=s&&s.parentElement;if(!c)return;c.scrollTo({left:s.offsetLeft+s.offsetWidth/2-c.clientWidth/2,behavior:smooth?'smooth':'auto'})}
function step(n){if($('#dig'))return digGo(Math.round(dig.c)+n);const c=$('#crate');if(!c)return;const on=c.querySelector('.sl.on');const t=on&&(n>0?on.nextElementSibling:on.previousElementSibling);t&&t.classList&&t.classList.contains('sl')&&centerOn(t,true)}

/* theme */
function isDark(){const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches}
function setTheme(t){
  document.documentElement.dataset.theme=t;try{localStorage.setItem('plak-theme',t)}catch{}
  const col=t==='dark'?'#121110':'#efece7';
  document.querySelectorAll('meta[name=theme-color]').forEach(m=>m.remove());
  const m=document.createElement('meta');m.name='theme-color';m.content=col;document.head.appendChild(m);
  chrome();
}

/* ---------- detail ---------- */
const kv=rows=>`<div class="kv">${rows.map(([k,v])=>`<div class="r"><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>`).join('')}</div>`;
const SVC={spotify:['Spotify\'da',q=>'https://open.spotify.com/search/'+encodeURIComponent(q)],apple:['Apple Music\'te',q=>'https://music.apple.com/search?term='+encodeURIComponent(q)],tidal:['Tidal\'da',q=>'https://listen.tidal.com/search?q='+encodeURIComponent(q)],ytm:['YouTube Music\'te',q=>'https://music.youtube.com/search?q='+encodeURIComponent(q)]};
const getSvc=()=>{try{const v=localStorage.getItem('plak-svc');return SVC[v]?v:''}catch{return''}};
function listenRow(){const s=getSvc();return`<div class="listen"><button type="button" class="lbtn" data-act="listen"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg><span>${s?SVC[s][0]+' dinle':'Dinle'}</span></button>${s?'<button type="button" class="lchg" data-act="svc" aria-label="Uygulamayı değiştir"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m7 10 5 5 5-5"/></svg></button>':''}</div><div class="svcs" hidden>${Object.entries(SVC).map(([k,[n]])=>`<button type="button" data-svc="${k}"${k===s?' aria-current="true"':''}><span>${n.replace(/'.*/,'')}</span>${k===s?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>':''}</button>`).join('')}</div>`}
function openSvc(k,r){try{localStorage.setItem('plak-svc',k)}catch{}const q=[r.artist,r.title].filter(Boolean).join(' ');window.open(SVC[k][1](q),'_blank','noopener')}
const mss=ms=>{const t=Math.round(ms/1000);return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
const SRCNOTE=u=>u?`<a class="srcn" href="${esc(u)}" target="_blank" rel="noopener">Data provided by Discogs.</a>`:'';
/* ---------- extras: 30 s previews (Apple's free search) + album story (Wikipedia) ---------- */
const nrm=x=>String(x||'').toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ı/g,'i').replace(/\(.*?\)|\[.*?\]/g,'').replace(/\b(remaster(ed)?|deluxe|edition|version|mono|stereo|\d{4})\b/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const XC=new Map();
function jsonp(u,ms=7000){return new Promise((ok,no)=>{const cb='_jp'+Math.random().toString(36).slice(2);const sc=document.createElement('script');const tm=setTimeout(()=>{done();no(new Error('timeout'))},ms);
  function done(){clearTimeout(tm);delete window[cb];sc.remove()}window[cb]=j=>{done();ok(j)};sc.onerror=()=>{done();no(new Error('net'))};sc.src=u+(u.includes('?')?'&':'?')+'callback='+cb;document.head.appendChild(sc)})}
async function itj(u){try{const r=await fetch(u);if(r.ok)return await r.json()}catch{}return jsonp(u)}
// official artwork from Apple when the free archive has no cover; blob if allowed, otherwise keep the https link
async function itCover(){
  const l=(await coverChoices().catch(()=>[])).filter(o=>o.src==='Apple Music'&&o.k!==3);return l.length?useCover(l[0].u):false}
async function coverChoices(){
  const A=nrm(draft.artist),T=nrm(draft.title),out=[],seen=new Set(),add=(u,src,t)=>{if(u&&!seen.has(u)){seen.add(u);out.push({u,src,k:t===undefined?1:t===T?0:nrm(t).startsWith(T)?2:3})}};
  for(const c of['tr','us']){
    let j;try{j=await itj(`https://itunes.apple.com/search?term=${encodeURIComponent(draft.artist+' '+draft.title)}&entity=album&limit=15&country=${c}`)}catch{continue}
    (j.results||[]).filter(x=>{const a=nrm(x.artistName);return a.includes(A)||A.includes(a)}).forEach(x=>add(String(x.artworkUrl100||'').replace(/\/\d+x\d+bb\./,'/1000x1000bb.'),'Apple Music',nrm(x.collectionName)));
  }
  if(draft.mbid)add(CAA+encodeURIComponent(draft.mbid)+'/front-500','Plak arşivi');
  // the plain album first, deluxe / legacy / remaster editions after it
  return out.filter(o=>/^https:\/\//.test(o.u)).sort((a,b)=>a.k-b.k).slice(0,12);
}
async function useCover(u){
  try{const r=await fetch(u);if(!r.ok)throw 0;await setCover(await r.blob());delete draft.coverUrl;return true}catch{}
  if(/coverartarchive/.test(u))return false;
  delete draft._blob;draft.hasCover=false;delete draft.coverPath;draft.coverUrl=u;$('#pv').innerHTML=cover(draft,u);return true}
async function itAlbum(r){
  const A=nrm(r.artist),T=nrm(r.title);if(!A||!T)return null;
  for(const c of['tr','us']){
    let j;try{j=await itj(`https://itunes.apple.com/search?term=${encodeURIComponent(r.artist+' '+r.title)}&entity=album&limit=10&country=${c}`)}catch{continue}
    const al=(j.results||[]).map(x=>({x,a:nrm(x.artistName),t:nrm(x.collectionName)})).filter(o=>(o.a.includes(A)||A.includes(o.a))&&(o.t===T||o.t.startsWith(T)||T.startsWith(o.t)));
    al.sort((p,q)=>(p.t===T?0:1)-(q.t===T?0:1)||(q.x.trackCount||0)-(p.x.trackCount||0));
    if(!al.length)continue;const al0=al[0].x;
    let k;try{k=await itj(`https://itunes.apple.com/lookup?id=${al0.collectionId}&entity=song&country=${c}`)}catch{continue}
    const songs=(k.results||[]).filter(x=>x.wrapperType==='track').sort((p,q)=>(p.discNumber-q.discNumber)||(p.trackNumber-q.trackNumber));
    if(songs.length)return{url:al0.collectionViewUrl,songs,art:String(al0.artworkUrl100||'').replace(/\/\d+x\d+bb\./,'/1000x1000bb.')};
  }return null}
async function wikiStory(r){
  for(const L of['tr','en']){
    let j;try{const q=`${r.title} ${r.artist} ${L==='tr'?'albüm':'album'}`;const x=await fetch(`https://${L}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=4&format=json&origin=*`);j=await x.json()}catch{continue}
    for(const h of(j.query?.search||[])){
      if(!nrm(h.title).includes(nrm(r.title).split(' ').slice(0,3).join(' ')))continue;
      let s;try{s=await(await fetch(`https://${L}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(h.title.replace(/ /g,'_'))}`)).json()}catch{continue}
      const txt=(s.description||'')+' '+(s.extract||'');
      if(s.type==='disambiguation'||!/alb[uü]m|album|LP|record|derleme|compilation/i.test(txt)||!nrm(txt).includes(nrm(r.artist).split(' ')[0]))continue;
      if(s.extract)return{text:s.extract,url:s.content_urls?.mobile?.page||s.content_urls?.desktop?.page,lang:L};
    }
  }return null}
function fitClamp(el,host){if(!el||!el.offsetParent)return;el.classList.add('ck');host=host||el;requestAnimationFrame(()=>{
  if(el.scrollHeight<=el.clientHeight+2){host.classList.add('open','nc');return}
  const b=document.createElement('button');b.type='button';b.className='rmore';b.textContent='Devamını oku +';
  b.onclick=e=>{e.stopPropagation();const o=host.classList.toggle('open');b.textContent=o?'Daha az göster':'Devamını oku +'};el.after(b)})}
// "<service>'da çal": the listen service the user picked, Spotify by default; Apple uses the exact album link when we have it
function playLink(pane,am){
  const a=pane.querySelector('.tacts');if(!a)return'';a.dataset.am=am||a.dataset.am||'';
  const d=pane.closest('dialog'),r=d&&cur().find(x=>x.id===d.dataset.id);if(!r)return'';
  const k=getSvc()||'spotify',u=k==='apple'&&a.dataset.am?a.dataset.am:SVC[k][1](r.artist+' '+r.title);
  const others=Object.keys(SVC).filter(x=>x!==k);
  return`<div class="tsplit"><a class="tmore tplay" href="${esc(u)}" target="_blank" rel="noopener">${SVC[k][0]} çal</a><button type="button" class="tmore tpick" aria-label="Başka uygulamada çal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m7 10 5 5 5-5"/></svg></button></div><div class="tsvc" hidden>${others.map(x=>`<button type="button" data-tsvc="${x}">${SVC[x][0]} çal</button>`).join('')}</div>`;
}
function trActs(pane,am){
  const kv=pane&&pane.querySelector('.kv.tk');if(!kv)return;const n=kv.querySelectorAll('.r.tr').length;
  if(!pane.querySelector('.tcount')){const h=document.createElement('h3');h.className='tcount';kv.before(h)}
  pane.querySelector('.tcount').textContent=n+' parça';
  let a=pane.querySelector('.tacts');if(!a){a=document.createElement('div');a.className='tacts';kv.after(a)}
  const open=kv.classList.contains('all');kv.classList.toggle('clip',n>4&&!open);
  a.innerHTML=(n>4?`<button type="button" class="tmore">${open?'Daha az göster':'Tüm parçalar'}</button>`:'')+playLink(pane,am);
  const pk=a.querySelector('.tpick'),m=a.querySelector('.tsvc');if(pk)pk.onclick=()=>{m.hidden=!m.hidden;buzz()};
  a.querySelectorAll('[data-tsvc]').forEach(x=>x.onclick=()=>{const d=pane.closest('dialog'),r=d&&cur().find(y=>y.id===d.dataset.id);if(!r)return;const k=x.dataset.tsvc;if(k==='apple'&&a.dataset.am){try{localStorage.setItem('plak-svc',k)}catch{}window.open(a.dataset.am,'_blank','noopener')}else openSvc(k,r);trActs(pane)});
  const b=a.querySelector('button.tmore:not(.tpick)');if(b)b.onclick=()=>{kv.classList.toggle('all');trActs(pane);if(!kv.classList.contains('all'))kv.scrollIntoView({block:'nearest',behavior:'smooth'})};
  a.hidden=!a.children.length;
}
let pvA=null,pvB=null;
function pvStop(){if(pvA){pvA.pause();pvA=null}if(pvB){pvB.classList.remove('pl');pvB=null}}
function pvPlay(b,u){if(pvB===b){pvStop();return}pvStop();pvA=new Audio(u);pvB=b;b.classList.add('pl');pvA.play().catch(()=>{pvStop();toast('Önizleme çalınamadı')});pvA.onended=pvStop}
async function enrich(d,r){
  const key=r.id+'|'+r.artist+'|'+r.title;let x=XC.get(key);
  if(!x){x={};XC.set(key,x);x.p=Promise.all([itAlbum(r).catch(()=>null),wikiStory(r).catch(()=>null)])}
  const[it,wk]=await x.p;if(d.dataset.id!==r.id||!d.open)return;
  const pane=d.querySelector('[data-pane=a]');
  if(it&&pane){
    let rows=[...pane.querySelectorAll('.r.tr')];
    if(!rows.length){const kv=pane.querySelector('.kv .none')?.closest('.kv');if(kv){kv.classList.add('tk');kv.innerHTML=it.songs.map((s,i)=>`<div class="r tr" data-ti="${i}"><span class="n">${i+1}</span><span class="trn"><b>${esc(s.trackName)}</b><small>${esc(s.artistName||r.artist)}</small></span><span class="du"></span></div>`).join('');rows=[...kv.querySelectorAll('.r.tr')]}}
    const used=new Set();
    rows.forEach((row,i)=>{const t=nrm(row.querySelector('.trn b')?.textContent);if(!t)return;
      let s=it.songs.find(z=>!used.has(z)&&nrm(z.trackName)===t)||it.songs.find(z=>!used.has(z)&&(nrm(z.trackName).startsWith(t)||t.startsWith(nrm(z.trackName))));
      if(!s&&rows.length===it.songs.length)s=it.songs[i];if(!s)return;used.add(s);
      const du=row.querySelector('.du');if(du&&!du.textContent&&s.trackTimeMillis)du.textContent=mss(s.trackTimeMillis);
      if(s.previewUrl){const b=document.createElement('button');b.type='button';b.className='pvb';b.setAttribute('aria-label','30 saniye dinle');
        b.innerHTML='<svg class="p" viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg><svg class="s" viewBox="0 0 24 24"><rect x="7" y="6" width="3.6" height="12" rx="1" fill="currentColor"/><rect x="13.4" y="6" width="3.6" height="12" rx="1" fill="currentColor"/></svg>';
        b.addEventListener('click',e=>{e.stopPropagation();pvPlay(b,s.previewUrl)});row.prepend(b);row.classList.add('hp')}});
    if(it.url&&rows.length)trActs(pane,it.url);
  }
  const st=d.querySelector('.story');
  if(wk&&st){st.classList.remove('open');st.innerHTML=`<h3>Albüm hikayesi</h3><p>${esc(wk.text)}</p><a href="${esc(wk.url||'')}" target="_blank" rel="noopener">Wikipedia${wk.lang==='en'?' (İngilizce)':''} · CC BY-SA</a>`;st.hidden=false;fitClamp(st.querySelector('p'),st)}
}
// swipe left/right on the detail page: the page follows the finger, then the next / previous record slides in
{let sx=0,sy=0,st=0,lock=0,dx=0;const D=()=>$('#det'),W=()=>innerWidth;
  const setX=(d,x,o)=>{d.style.setProperty('--sx',x+'px');d.style.setProperty('--so',o)};
  document.addEventListener('touchstart',e=>{const d=D();if(!d||!d.open||!d.contains(e.target)||e.touches.length>1||e.target.closest('input,textarea,.tsvc'))return;sx=e.touches[0].clientX;sy=e.touches[0].clientY;st=Date.now();lock=0;dx=0},{passive:true});
  document.addEventListener('touchmove',e=>{const d=D();if(!st||!d)return;const t=e.touches[0];dx=t.clientX-sx;const dy=t.clientY-sy;
    if(!lock){if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)*1.1)lock=1;else if(Math.abs(dy)>10){st=0;return}else return;d.classList.add('drag','mv')}
    e.preventDefault();setX(d,dx*.9,Math.max(.3,1-Math.abs(dx)/W()))},{passive:false});
  document.addEventListener('touchend',()=>{const d=D();if(!st||!d)return;st=0;if(!lock)return;d.classList.remove('drag');
    const l=filtered(),i=l.findIndex(x=>x.id===d.dataset.id),n=i<0?null:l[i+(dx<0?1:-1)];
    if(Math.abs(dx)<W()*.22||!n){d.classList.add('snap');setX(d,0,1);setTimeout(()=>d.classList.remove('snap','mv'),260);return}
    d.classList.add('snap');setX(d,dx<0?-W():W(),0);
    setTimeout(()=>{d.classList.remove('snap');setX(d,dx<0?W()*.6:-W()*.6,0);openDet(n.id);const sc=d.querySelector('.scroll');if(sc)sc.scrollTop=0;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{d.classList.add('snap');setX(d,0,1);setTimeout(()=>d.classList.remove('snap','mv'),300)}))},200)},{passive:true});
}
/* detail: soft grainy ribbon behind the cover, in the cover's own colours; it starts under the status bar and scrolls away with the page */
function ribCols(img){
  const N=48,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,N,N);const d=x.getImageData(0,0,N,N).data;
  // three tiers per hue: vivid pixels set the colour; if a cover has almost none, its softer tints do (a pale blue sky stays blue, never white); grey only for a truly black-and-white cover
  const T=[{},{}],P=N*N;let nr=0,ng=0,nb=0,nn=0;
  // an image that wasn't decoded yet reads back as empty pixels on iPhone; that used to come out as plain grey/white, so treat it as a failed read
  {let op=0;for(let k=3;k<d.length;k+=4)if(d[k]>200)op++;if(op<P*.3)throw new Error('blank')}
  for(let k=0;k<d.length;k+=4){const r=d[k],g=d[k+1],b=d[k+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b),sat=mx?(mx-mn)/mx:0;
   if(mx<28||(mn>235&&sat<.06)){continue}
   let h=0;if(mx!==mn){h=mx===r?(g-b)/(mx-mn):mx===g?2+(b-r)/(mx-mn):4+(r-g)/(mx-mn);h=(h*60+360)%360}
   const t=sat>=.22&&mx>=60?0:sat>=.07&&mx>=40?1:-1;
   if(t<0){nr+=r;ng+=g;nb+=b;nn++;continue}
   const key=Math.round(h/20)%18,w=Math.pow(sat,1.3)*(.35+mx/255),B=T[t][key]||(T[t][key]={w:0,r:0,g:0,b:0,n:0,h:key});B.w+=w;B.n++;B.r+=r*w;B.g+=g*w;B.b+=b*w}
  const pick=(bins,min)=>Object.values(bins).filter(B=>B.n>=min).sort((a,b)=>b.w-a.w);
  let hues=pick(T[0],Math.max(5,P*.004)),soft=false;
  if(hues.reduce((s,B)=>s+B.n,0)<P*.012){const m=pick(T[1],P*.02);if(m.length){hues=m;soft=true}else if(!hues.length)hues=pick(T[0],3)}
  // neighbouring hue bins are the same colour: keep the strongest of each family so the strands differ
  // only colours with real presence on the cover (at least 12% of the strongest); prefer different colour families, then fill with near tones
  const strong=hues.filter(B=>B.w>=(hues[0]?hues[0].w:0)*.12),near=(a,b)=>Math.min(Math.abs(a.h-b.h),18-Math.abs(a.h-b.h))<=1;
  const out=[];for(const B of strong)if(out.length<3&&!out.some(o=>near(o,B)))out.push(B);for(const B of strong)if(out.length<3&&!out.includes(B))out.push(B);
  let top=out.map(B=>vivid([B.r/B.w,B.g/B.w,B.b/B.w],soft?1:0));
  if(!top.length){top=[vivid(nn?[nr/nn,ng/nn,nb/nn]:[128,128,128],2)]}
  while(top.length<3)top.push(top[top.length-1]);return top}
/* lift a colour into a luminous range: never near-black, never paper-white. mode 0 vivid, 1 soft tint (pushed to a clear hue), 2 black-and-white cover (calm mid grey) */
function vivid([r,g,b],mode){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let h=0,s=0;
  if(mx!==mn){const dd=mx-mn;s=l>.5?dd/(2-mx-mn):dd/(mx+mn);h=mx===r?(g-b)/dd+(g<b?6:0):mx===g?(b-r)/dd+2:(r-g)/dd+4;h*=60}
  const L=mode===2?.5:Math.min(.6,Math.max(.46,l)),S=mode===2?Math.min(s,.1):mode===1?Math.max(.45,Math.min(.7,s*1.6)):Math.max(.55,Math.min(.88,s*1.15));
  return hslRgb(`hsl(${h.toFixed(0)} ${(S*100).toFixed(0)}% ${(L*100).toFixed(0)}%)`)}
/* fine grain inside the colour only: solid core stays smooth, the fading edge breaks into clean dots of the same colour (no grey haze) */
function grainify(x,W,H,core){
  core=core||.5;const im=x.getImageData(0,0,W,H),d=im.data;
  for(let i=0;i<d.length;i+=4){const a=d[i+3]/255;if(!a)continue;
    if(a>=core){d[i+3]=Math.min(255,(a+(Math.random()-.5)*.08)*255);continue}
    const p=Math.pow(a/core,1.6);d[i+3]=Math.random()<p?(core*(.75+.25*Math.random()))*255:0}
  x.putImageData(im,0,0)}
/* grainy airbrushed ribbon: soft colour dabs along a smooth curve, then stochastic grain so the edges scatter like sprayed pigment */
function flowPaint(cv,cols,seed,dark){
  const W=cv.width,H=cv.height,x=cv.getContext('2d');x.clearRect(0,0,W,H);
  let s=seed>>>0||1;const rnd=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296};
  const hex=c=>{const m=String(c).match(/\d+/g);return m?m.slice(0,3).map(Number):[120,120,120]};
  const C=cols.map(hex);
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const colAt=t=>{const n=C.length-1,f=Math.min(n-1e-6,Math.max(0,t*n)),i=Math.floor(f);return mix(C[i],C[i+1]||C[i],f-i)};
  // curve: cubic bezier chain through 4 points, varying with seed
  const v=rnd();
  const j=()=>(rnd()-.5)*.12;const P=v<.5?[[-.15,.12+j()],[.42+j(),.22+j()],[.62+j(),.6+j()],[1.15,.8+j()]]:[[1.15,.1+j()],[.58+j(),.24+j()],[.38+j(),.6+j()],[-.15,.82+j()]];
  const cr=(p0,p1,p2,p3,t)=>{const t2=t*t,t3=t2*t;return [0,1].map(i=>.5*((2*p1[i])+(-p0[i]+p2[i])*t+(2*p0[i]-5*p1[i]+4*p2[i]-p3[i])*t2+(-p0[i]+3*p1[i]-3*p2[i]+p3[i])*t3))};
  const pts=[P[0],...P,P[P.length-1]];
  const at=t=>{const n=pts.length-3,f=Math.min(n-1e-6,t*n),i=Math.floor(f);return cr(pts[i],pts[i+1],pts[i+2],pts[i+3],f-i)};
  const strands=4,base=Math.min(W,H)*.14;
  for(let k=0;k<strands;k++){
    const off=(k-(strands-1)/2)*base*.5*(1+.4*Math.sin(k*2.3)),shift=k*.12-.18,wk=1-.18*Math.abs(k-1.5);
    for(let t=0;t<=1;t+=.004){
      const p=at(t),q=at(Math.min(1,t+.004));const dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx*W,dy*H)||1;const nx=-dy*H/L,ny=dx*W/L;
      const taper=Math.pow(Math.sin(Math.PI*Math.min(1,Math.max(0,t))),.7);const wob=Math.sin(t*3+k*1.9)*base*.35*taper;
      const X=p[0]*W+nx*(off+wob),Y=p[1]*H+ny*(off+wob);
      const r=base*(.3+1.05*Math.pow(taper,1.4))*wk*(.8+.3*Math.sin(t*3.3+k*2.1));
      const c=mix(colAt(Math.min(1,Math.max(0,t+shift))),C[k%C.length],.75);
      const g=x.createRadialGradient(X,Y,0,X,Y,r);
      g.addColorStop(0,`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${.1*taper+.012})`);g.addColorStop(1,`rgba(${c[0]|0},${c[1]|0},${c[2]|0},0)`);
      x.fillStyle=g;x.fillRect(X-r,Y-r,2*r,2*r);
    }
  }
  grainify(x,W,H,.42);
}
/* read a cover's palette reliably: fetch the bytes and decode them ourselves (no lazy/async-decode blanks, no tainted canvas),
   then the on-page image after decode(), then a CORS copy. Cached per address. */
const PAL=new Map();
async function coverPal(img){
  const src=img&&(img.currentSrc||img.src||img.getAttribute('src'));if(!src)return null;if(PAL.has(src))return PAL.get(src);
  const tmo=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),ms))]);
  const tries=[
    async()=>{if(typeof createImageBitmap!=='function')throw 0;const res=await fetch(src,/^blob:|^data:/.test(src)?{}:{mode:'cors',credentials:'omit'});if(!res.ok)throw 0;const bm=await createImageBitmap(await res.blob());try{return ribCols(bm)}finally{bm.close&&bm.close()}},
    async()=>{if(!img.complete||!img.naturalWidth)await new Promise((ok,no)=>{img.addEventListener('load',ok,{once:true});img.addEventListener('error',no,{once:true})});try{await img.decode()}catch{}return ribCols(img)},
    async()=>{if(!/^https?:/i.test(src))throw 0;const im=new Image();im.crossOrigin='anonymous';im.src=src+(src.includes('?')?'&':'?')+'rib=1';await im.decode();return ribCols(im)}];
  for(const t of tries){try{const c=await tmo(t(),6000);if(c&&c.length){PAL.set(src,c);return c}}catch{}}
  return null}
function detRib(d,r){
  d.querySelector('.drib')?.remove();
  const w=document.createElement('div');w.className='drib';w.setAttribute('aria-hidden','true');d.prepend(w);
  const sc=d.querySelector('.scroll');if(sc)sc.addEventListener('scroll',()=>{w.style.transform=`translateY(${-sc.scrollTop}px)`},{passive:true});
  const draw=cols=>{if(!cols||!cols.length)return;const cv=document.createElement('canvas'),k=Math.min(3,devicePixelRatio||1);
    cv.width=Math.round((w.clientWidth||390)*k);cv.height=Math.round((w.clientHeight||560)*k);w.appendChild(cv);
    // light paper: no lift toward white (it washed the colours out); deepen and saturate a little instead
    const deep=c=>{const m=String(c).match(/\d+/g);if(!m)return c;let [R,G,B]=m.slice(0,3).map(Number);const a=(R+G+B)/3;return `rgb(${[R,G,B].map(v=>Math.max(0,Math.min(255,(a+(v-a)*1.3)*.9))|0).join(',')})`};
    const lit=(c,f)=>{const m=String(c).match(/\d+/g);if(!m)return c;let [R,G,B]=m.slice(0,3).map(Number);const a=(R+G+B)/3;[R,G,B]=[R,G,B].map(v=>Math.max(0,Math.min(255,a+(v-a)*1.35)));f=f??.3;return `rgb(${R+(255-R)*f|0},${G+(255-G)*f|0},${B+(255-B)*f|0})`};
    try{flowPaint(cv,cols.map(c=>isDark()?lit(c,.12):deep(c)),hash(String(r.id))||7)}catch{}requestAnimationFrame(()=>w.classList.add('on'))};
  const img=d.querySelector('.dart img');
  // fallback: the record's stored cover tint if it is rgb, else a calm hue from the title (never a dark hsl parsed as rgb)
  const fall=()=>{const t=String(r.color||'');if(/^rgb/i.test(t)){const v=t.match(/\d+/g).slice(0,3).map(Number),mx=Math.max(...v),q=mx?(mx-Math.min(...v))/mx:0,c=vivid(v,q>=.22?0:q>=.07?1:2);draw([c,c,c]);return}
    const h=hash((r.artist||'')+(r.title||''))%360,hc=(H,S,L)=>{S/=100;L/=100;const f=n=>{const k=(n+H/30)%12,a=S*Math.min(L,1-L);return Math.round(255*(L-a*Math.max(-1,Math.min(k-3,9-k,1))))};return `rgb(${f(0)},${f(8)},${f(4)})`};
    draw([hc(h,60,52),hc((h+40)%360,55,48),hc((h+300)%360,50,55)])};
  if(!img){fall();return}
  coverPal(img).then(c=>c?draw(c):fall())
}
let detFrom=null,detLast=null;
function openDet(id){
  const r=cur().find(x=>x.id===id);if(!r)return;if(!$('#det').open)detFrom=id;detLast=id;const ro=!!state.friend;
  // older records lost their vinyl colour to the cover tint: fetch it once from the archive, show it next time
  if(!ro&&!r.vcolor&&!r._vct&&r.barcode&&navigator.onLine){r._vct=1;aiFind(null,'arsiv',r.barcode).then(a=>{if(a&&!a.err&&a.color){r.vcolor=a.color;putRec(r).catch(()=>{})}else putRec(r).catch(()=>{})}).catch(()=>{})}
  const chips=[r.year,...String(r.genre||'').split(/\s*[,/]\s*/)].map(x=>String(x||'').trim()).filter(Boolean);
  const relD=r.released&&/^\d{4}-\d{2}-\d{2}$/.test(r.released)?new Date(r.released).toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'}):r.released;
  const ed=[['Çıkış',[relD||r.pressYear,r.country].filter(Boolean).join(', ')],['Renk',r.vcolor||(r.color&&!/^(rgb|hsl|#)/i.test(r.color)?r.color:'')],['Plak şirketi',r.label],['Katalog no',r.catno],['Format',r.format],['Barkod',r.barcode],['Plak',r.cond],['Kapak',r.sleeve],['Alış fiyatı',money(r.price)],['Nereden',r.from]].filter(x=>x[1]);
  const tr=(r.tracks||'').split('\n').map(s=>s.trim()).filter(Boolean).map(t=>{let du='';const q=t.match(/\s+\(?(\d{1,2}:\d{2})\)?$/);if(q){du=q[1];t=t.slice(0,q.index)}const m=t.match(/^([A-Z]?\d{1,2}|[A-Z]\d?)\s+(.*)$/);return m?[m[1],m[2],du]:['',t,du]});
  const d=$('#det');d.dataset.id=r.id;
  d.innerHTML=`<div class="nav"><button class="ic" type="button" data-act="close" aria-label="Kapat">${I.down}</button>${ro?'<span style="width:44px"></span>':`<button class="tx" type="button" data-act="edit" data-id="${esc(r.id)}">Düzenle</button>`}</div>
  <div class="scroll"><div class="dt">
   <div class="hero"><div class="dart" style="--lab:${esc(spineColors(r)[0])}">${(()=>{const cu=urls.get(r.id)||(r.coverUrl&&/^https:\/\//.test(r.coverUrl)?r.coverUrl:'');return `<div class="disc${cu?' img':''}"${cu?` style="--labimg:url('${esc(cu)}')"`:''}></div>`})()}<div class="isl"></div>${cover(r)}</div></div>
   <div class="info">
    <div class="ttl"><h2>${esc(r.title)}</h2><p>${esc(r.artist)}${r.year?' · '+esc(r.year):''}</p></div>
    ${r.want&&!ro?`<div class="listen ow"><button type="button" class="lbtn own" data-act="own" data-id="${esc(r.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg><span>Aldım, koleksiyona ekle</span></button></div>`:''}
    ${listenRow()}
    <div class="pills" role="tablist"><button type="button" role="tab" aria-selected="true" data-tab="a">Albüm</button><button type="button" role="tab" aria-selected="false" data-tab="b">Baskı</button><button type="button" role="tab" aria-selected="false" data-tab="c">Notlar</button></div>
    <div data-pane="a">${chips.length?`<p class="tagl" lang="en">${chips.map(c=>`<span>${esc(c)}</span>`).join('<i>·</i>')}</p>`:''}${tr.length?`<div class="kv tk">${tr.map(([n,t,du],i)=>`<div class="r tr" data-ti="${i}"><span class="n">${esc(n)}</span><span class="trn"><b>${esc(t)}</b><small>${esc(r.artist)}</small></span><span class="du">${esc(du)}</span></div>`).join('')}</div>`:'<div class="kv"><span class="r none">Parça listesi yok</span></div>'}<div class="story" hidden></div></div>
    <div data-pane="b" hidden>${ed.length||r.relNotes?`<div class="bcard">${ed.length?kv(ed):''}${r.relNotes?`<p class="bnote" role="button" tabindex="0">${esc(r.relNotes)}</p>`:''}</div>`:'<div class="kv"><span class="r none">Baskı bilgisi yok</span></div>'}</div>
    <div data-pane="c" hidden><div class="kv">${r.notes?`<div class="r txt">${esc(r.notes)}</div>`:'<span class="r none">Not yok</span>'}${r.added?`<div class="r"><span class="k">Rafa eklendi</span><span class="v">${esc(new Date(r.added).toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'}))}</span></div>`:''}</div></div>
    ${ro?`<div style="height:96px"></div>${FAB(`type="button" data-act="copy" data-w="" data-id="${esc(r.id)}"`,`type="button" data-act="copy" data-w="1" data-id="${esc(r.id)}"`)}`:''}
    ${r.srcUrl?`<p class="srcp">${SRCNOTE(r.srcUrl)}</p>`:''}
    ${ro?'':`<button class="del" type="button" data-act="del" data-id="${esc(r.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2"/></svg><span>Plağı sil</span></button>`}
   </div></div></div>`;
  const wasOpen=d.open;if(!d.open)d.showModal();buzz();
  // pull the record out only once the sheet has finished sliding up, so the motion is actually seen
  {const dr=d.querySelector('.dart');if(dr)setTimeout(()=>dr.classList.add('out'),wasOpen?120:560)}
  detRib(d,r);
trActs(d.querySelector('[data-pane=a]'));enrich(d,r);
  if(r.hasLabel&&!ro)getCover(r.id+':label').then(b=>{if(!b)return;const u=URL.createObjectURL(b);const disc=d.querySelector('.disc');if(disc){disc.style.setProperty('--labimg',`url(${u})`);disc.classList.add('img')}}).catch(()=>{});
}
$('#det').addEventListener('click',async e=>{
  const d=$('#det');
  const t=e.target.closest('[data-tab]');
  if(t){d.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b===t));d.querySelectorAll('[data-pane]').forEach(p=>p.hidden=p.dataset.pane!==t.dataset.tab);d.querySelectorAll('.bnote:not(.ck)').forEach(x=>fitClamp(x));buzz();return}
  const sv=e.target.closest('[data-svc]');
  if(sv){const r=cur().find(x=>x.id===d.dataset.id);if(r){openSvc(sv.dataset.svc,r);const l=d.querySelector('.listen');l.outerHTML=listenRow().split('<div class="svcs"')[0];d.querySelector('.svcs').hidden=true;d.querySelectorAll('[data-svc]').forEach(x=>{const on=x.dataset.svc===sv.dataset.svc;x.toggleAttribute('aria-current',on)})}return}
  const b=e.target.closest('[data-act]');if(!b)return;
  if(b.dataset.act==='listen'||b.dataset.act==='svc'){const k=getSvc();const r=cur().find(x=>x.id===d.dataset.id);if(b.dataset.act==='listen'&&k&&r){openSvc(k,r);return}const p=d.querySelector('.svcs');p.hidden=!p.hidden;buzz();return}
  if(b.dataset.act==='own'){const r=state.recs.find(x=>x.id===b.dataset.id);if(!r)return;r.want=false;r.added=Date.now();r.updated=Date.now();await putRec(r);pushRec(r).catch(()=>{});sheetClose(d);state.list='raf';try{localStorage.setItem('plak-list','raf')}catch{}render();const s=$('#crate')&&$('#crate').querySelector(`[data-id="${CSS.escape(r.id)}"]`);if(s)centerOn(s,false);toast('Koleksiyonuna eklendi');buzz();return}
  if(b.dataset.act==='copy'){const src=cur().find(x=>x.id===b.dataset.id);if(!src)return;const w=b.dataset.w==='1';
    const mine=state.recs.find(x=>(x.artist||'').toLocaleLowerCase('tr')===(src.artist||'').toLocaleLowerCase('tr')&&(x.title||'').toLocaleLowerCase('tr')===(src.title||'').toLocaleLowerCase('tr'));
    if(mine){toast(mine.want?'Bu plak zaten istek listende':'Bu plak zaten koleksiyonunda');return}
    const {id,coverPath,hasCover,added,updated,notes,price,from,cond,sleeve,...rest}=src;const rec={...rest,id:newId(),want:w,added:Date.now(),updated:Date.now(),coverUrl:src.coverUrl||(coverPath&&cloud.sb?pub(coverPath):'')};
    await putRec(rec);state.recs.push(rec);pushRec(rec).catch(()=>{});toast(w?'İstek listene eklendi':'Koleksiyonuna eklendi');buzz();return}
  if(b.dataset.act==='close')sheetClose(d);
  if(b.dataset.act==='edit'){d.close();openForm(b.dataset.id)}
  if(b.dataset.act==='del'){
    if(!b.dataset.sure){b.dataset.sure=1;b.querySelector('span').textContent='Silmek için tekrar dokun';b.classList.add('sure');setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.classList.remove('sure');b.querySelector('span').textContent='Plağı sil'}},4000);return}
    const id=b.dataset.id;await delRec(id);await delCover(id).catch(()=>{});
    if(urls.has(id)){URL.revokeObjectURL(urls.get(id));urls.delete(id)}
    state.recs=state.recs.filter(x=>x.id!==id);sheetClose(d);render();toast('Silindi');delRemote(id);
  }
});

/* ---------- add / edit form ---------- */
let draft=null;
const GROUPS=[
  ['Albüm',[['artist','Sanatçı','Gerekli'],['title','Albüm','Gerekli'],['year','Yıl',''],['genre','Tür','']]],
  ['Baskı',[['label','Plak şirketi',''],['catno','Katalog no',''],['format','Format',''],['country','Ülke','']]],
  ['Benim kopyam',[['cond','Plak kondisyonu','sel'],['sleeve','Kapak kondisyonu','sel'],['price','Alış fiyatı (₺)',''],['from','Nereden','']]]
];
const COND=['','M','NM','VG+','VG','G+','G','F','P'];
function openForm(id){
  const r=id?state.recs.find(x=>x.id===id):null;
  draft=r?{...r}:{id:newId(),format:'LP',want:state.list==='want'&&!state.friend};
  const f=$('#frm');
  f.innerHTML=`<form id="ff" novalidate style="display:contents">
  <div class="nav"><button class="tx" type="button" data-act="close">Vazgeç</button><span class="t">${r?'Düzenle':'Yeni plak'}</span>${r?'<button class="tx b" type="submit">Kaydet</button>':'<span style="width:60px"></span>'}</div>
  <div class="scroll">
   ${r?'':`<label class="cam" data-cam="1"><span class="ci">${I.cam}</span><span><b>Fotoğrafını çek</b><small>Arka kapaktaki barkod en iyisi. Barkod yoksa ön kapağı çek.</small></span><input type="file" id="snap" accept="image/*" capture="environment" hidden></label>`}
   <p class="msg" id="mqMsg"></p>
   <div class="fsr"><label>${I.mag}<input id="mq" type="search" enterkeyhint="search" placeholder="Ya da ara: sanatçı, albüm, barkod" aria-label="Plak ara" autocomplete="off"></label></div>
   <div class="res" id="res"></div>
   <div class="fcov"><div id="pv">${cover(draft)}</div><div class="fcl"><label>Kapak fotoğrafı seç<input type="file" id="img" accept="image/*" hidden></label><button type="button" class="fcf" data-act="findcov">Kapağı internetten bul</button></div></div><div id="cpk"></div>
   ${GROUPS.map(([h,fs])=>`<div class="fg"><h4>${h}</h4>${fs.map(([k,l,ph])=>`<div class="fr"><label for="f-${k}">${l}</label>${ph==='sel'?`<select id="f-${k}" name="${k}">${COND.map(c=>`<option value="${c}"${(draft[k]||'')===c?' selected':''}>${c||'—'}</option>`).join('')}</select>`:`<input id="f-${k}" name="${k}" value="${esc(draft[k]||'')}" placeholder="${ph}" ${k==='year'||k==='price'?'inputmode="numeric"':''} autocomplete="off">`}</div>`).join('')}</div>`).join('')}
   <div class="fg"><h4>Parçalar</h4><textarea name="tracks" rows="5" placeholder="Her satıra bir parça">${esc(draft.tracks||'')}</textarea></div>
   <div class="fg"><h4>Notlar</h4><textarea name="notes" rows="3" placeholder="Nereden geldi, nasıl çalıyor…">${esc(draft.notes||'')}</textarea></div>
  <div style="height:${r?0:96}px"></div></div>${r?'':FAB('type="submit" value=""','type="submit" value="1"')}</form>`;
  f.showModal();
}
const formVals=()=>{const fd=new FormData($('#ff'));for(const [k,v] of fd)if(typeof v==='string')draft[k]=v.trim();return draft};
function setField(k,v){const el=$('#ff').elements[k];if(el&&v!=null&&v!==''){el.value=String(v);draft[k]=String(v)}}
$('#frm').addEventListener('click',e=>{
  const fc=e.target.closest('[data-act=findcov]');if(fc){formVals();if(!draft.artist||!draft.title){toast('Önce sanatçı ve albüm adını yaz');return}fc.disabled=true;fc.textContent='Aranıyor…';coverChoices().then(l=>{fc.disabled=false;fc.textContent='Kapağı internetten bul';const box=$('#cpk');if(!l.length){box.innerHTML='';toast('Kapak bulunamadı');return}
    box.innerHTML=`<p class="cph">Birini seç</p><div class="cpg">${l.map(o=>`<button type="button" class="cpi" data-cu="${esc(o.u)}" aria-label="${esc(o.src)} kapağı"><img src="${esc(o.u.replace('/1000x1000bb.','/300x300bb.'))}" alt="" loading="lazy"></button>`).join('')}</div>`;box.scrollIntoView({behavior:'smooth',block:'nearest'})});return}
  const ci=e.target.closest('[data-cu]');if(ci){ci.setAttribute('aria-busy','true');useCover(ci.dataset.cu).then(ok=>{$('#cpk').innerHTML='';toast(ok?'Kapak değişti. Kaydetmeyi unutma.':'Bu kapak alınamadı')});return}
  const f=$('#frm');if(e.target===f||e.target.closest('[data-act=close]'))return sheetClose(f);
  if(e.target.closest('#mqBtn'))search();
  const ri=e.target.closest('.ri');if(ri)pick(ri);
});
$('#frm').addEventListener('keydown',e=>{if(e.target.id==='mq'&&e.key==='Enter'){e.preventDefault();search()}});
$('#frm').addEventListener('change',async e=>{
  if(e.target.id==='snap'&&e.target.files[0]){const f=e.target.files[0];e.target.value='';return photoFind(f)}
  if(e.target.id!=='img'||!e.target.files[0])return;
  try{const small=await shrink(e.target.files[0],1000);await setCover(small)}catch(err){toast(err.message)}
});
async function setCover(blob){
  draft._blob=blob;draft.color=await avgColor(blob);
  const u=URL.createObjectURL(blob);draft._preview=u;
  $('#pv').innerHTML=cover(draft,u);
}
$('#frm').addEventListener('submit',async e=>{
  e.preventDefault();formVals();if(e.submitter&&e.submitter.closest('.fab'))draft.want=e.submitter.value;
  if(!draft.artist||!draft.title){toast('Sanatçı ve albüm adı gerekli');return}
  draft.want=draft.want==='1'||draft.want===true;const {_blob,_preview,_labelImg,_photo,_photoBack,_scan,_official,...rec}=draft;rec.added=rec.added||Date.now();rec.updated=Date.now();if(_blob)delete rec.coverPath;
  try{
    if(_blob){await putCover(rec.id,_blob);rec.hasCover=true;if(urls.has(rec.id))URL.revokeObjectURL(urls.get(rec.id));urls.set(rec.id,_preview)}
    if(_labelImg){await putCover(rec.id+':label',_labelImg);rec.hasLabel=true}
    if(!rec.hasCover&&urls.has(rec.id)){URL.revokeObjectURL(urls.get(rec.id));urls.delete(rec.id)}
    await putRec(rec);
    const i=state.recs.findIndex(x=>x.id===rec.id);i<0?state.recs.push(rec):state.recs[i]=rec;
    if(rec.barcode&&rec.mbid)bcSet(rec.barcode,rec.mbid);
    if(_scan)scanSet(_scan,{st:rec.want?'istek':'eklendi',rid:rec.id,title:rec.title,artist:rec.artist,mbid:rec.mbid||''});sheetClose($('#frm'));render();toast(rec.want?'İstek listene eklendi':'Kaydedildi');buzz();pushRec(rec).catch(()=>{});setTimeout(()=>fixCovers().catch(()=>{}),3000);
  }catch(err){toast('Kaydedilemedi: '+(err&&err.message||'hata'))}
});
function shrink(file,max){return new Promise((res,rej)=>{const i=new Image();const u=URL.createObjectURL(file);i.onload=()=>{const s=Math.min(1,max/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*s);c.height=Math.round(i.height*s);c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?res(b):rej(new Error('Görsel işlenemedi')),'image/jpeg',.86)};i.onerror=()=>rej(new Error('Görsel açılamadı'));i.src=u})}
function avgColor(blob){return new Promise(res=>{const i=new Image();const u=URL.createObjectURL(blob);i.onload=()=>{try{const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.drawImage(i,0,0,8,8);const d=x.getImageData(0,0,8,8).data;let r=0,g=0,b=0;for(let k=0;k<d.length;k+=4){r+=d[k];g+=d[k+1];b+=d[k+2]}const n=d.length/4,f=v=>Math.round(v/n*.8);res(`rgb(${f(r)},${f(g)},${f(b)})`)}catch{res('')}URL.revokeObjectURL(u)};i.onerror=()=>res('');i.src=u})}

/* ---------- record search (MusicBrainz + Cover Art Archive, no key needed) ---------- */
const MB='https://musicbrainz.org/ws/2/';
const CAA='https://coverartarchive.org/release/';
let mbLast=0;
async function mb(path){
  const wait=1100-(Date.now()-mbLast);if(wait>0)await new Promise(r=>setTimeout(r,wait));mbLast=Date.now();
  let r;for(let k=0;k<4;k++){
    r=await fetch(MB+path+(path.includes('?')?'&':'?')+'fmt=json',{headers:{Accept:'application/json'}});
    if(r.status!==503&&r.status!==429)break;
    await new Promise(res=>setTimeout(res,1500*(k+1)));mbLast=Date.now();
  }
  if(!r.ok)throw new Error(r.status===503?'Arama servisi meşgul, birkaç saniye sonra tekrar dene':'Arama başarısız ('+r.status+')');
  return r.json();
}
const luq=s=>s.replace(/([+\-&|!(){}\[\]^"~*?:\\/])/g,'\\$1');
async function search(){
  const q=($('#mq').value||'').trim();const msg=$('#mqMsg'),res=$('#res');
  if(!q){msg.textContent='Bir sanatçı, albüm ya da barkod yaz.';return}
  if(!navigator.onLine){msg.textContent='Plak arama için internet gerekiyor.';return}
  msg.textContent='Aranıyor…';res.innerHTML='';
  const digits=q.replace(/\D/g,'');
  try{
    const list=/^\d{8,14}$/.test(digits)&&digits.length===q.replace(/\s/g,'').length?await byBarcode(digits):await byText(q);
    if(!list.length){msg.textContent='Sonuç yok. Yazımı değiştirip tekrar dene ya da elle doldur.';return}
    msg.textContent=`${list.length} baskı bulundu. Seninkine dokun.`;
    showList(list);
  }catch(err){msg.textContent=err.message||'Arama yapılamadı.'}
}
// barcodes the user confirmed by saving a record: repeat scans need no lookup
const bcKey=c=>String(c||'').replace(/\D/g,'').replace(/^0+/,'');
function bcGet(c){try{return (JSON.parse(localStorage.getItem('plak-bc')||'{}'))[bcKey(c)]||''}catch{return''}}
function bcSet(c,mbid){try{const m=JSON.parse(localStorage.getItem('plak-bc')||'{}');m[bcKey(c)]=mbid;localStorage.setItem('plak-bc',JSON.stringify(m))}catch{}}
// a release really is this barcode only if its barcode or catalogue number says so
function bcMatch(r,code){const k=bcKey(code),cn=k.slice(0,-1);return bcKey(r.barcode)===k||(r['label-info']||[]).some(li=>bcKey(li['catalog-number'])===cn&&cn.length>=8)}
async function byBarcode(code){
  const j=await mb('release?limit=25&query='+encodeURIComponent('barcode:'+code));
  let l=j.releases||[];
  if(!l.length&&code.length===12){const k=await mb('release?limit=25&query='+encodeURIComponent('barcode:0'+code));l=k.releases||[]}
  if(!l.length&&code.length===13&&code[0]==='0'){const k=await mb('release?limit=25&query='+encodeURIComponent('barcode:'+code.slice(1)));l=k.releases||[]}
  // many label codes (Sony, Universal, Warner) use the barcode without its check digit as catalogue number
  if(!l.length){const cn=code.replace(/^0+/,'').slice(0,-1);if(cn.length>=8){const k=await mb('release?limit=25&query='+encodeURIComponent(`catno:"${cn}"`)).catch(()=>({}));
    const dg=x=>String(x||'').replace(/\D/g,'').replace(/^0+/,'');
    // keep only releases whose catalogue number really is these digits (search is fuzzy)
    l=(k.releases||[]).filter(r=>(r['label-info']||[]).some(li=>dg(li['catalog-number'])===cn)||dg(r.barcode)===dg(code))}}
  // search results can be loose: keep only releases whose barcode (or catalogue number) really is this code
  {const dg=x=>String(x||'').replace(/\D/g,'').replace(/^0+/,''),k=dg(code),cn=k.slice(0,-1);l=l.filter(r=>dg(r.barcode)===k||(cn.length>=8&&(r['label-info']||[]).some(li=>dg(li['catalog-number'])===cn)))}
  return l;
}
async function byText(q){
  let j=await mb('release?limit=25&query='+encodeURIComponent(`(${luq(q)}) AND format:*vinyl*`));
  if(!(j.releases||[]).length)j=await mb('release?limit=25&query='+encodeURIComponent(luq(q)));
  return j.releases||[];
}
function showList(list){
    $('#res').innerHTML=list.map(x=>{
      const ar=(x['artist-credit']||[]).map(a=>a.name+(a.joinphrase||'')).join('');
      const fm=[...new Set((x.media||[]).map(m=>m.format).filter(Boolean))].join(', ');
      const lab=(x['label-info']||[])[0]||{};
      const sub=[x.date&&x.date.slice(0,4),x.country,fm,lab.label&&lab.label.name,lab['catalog-number']].filter(Boolean).join(' · ');
      return `<button type="button" class="ri" data-mbid="${esc(x.id)}"><div class="th" style="background-image:url('${esc(CAA+x.id+'/front-250')}')"></div><div><b>${esc(x.title)} — ${esc(ar)}</b><span>${esc(sub)}</span></div></button>`;
    }).join('');
}
async function pick(el){
  if(el.getAttribute('aria-busy')==='true')return;
  el.setAttribute('aria-busy','true');
  const ok=await pickId(el.dataset.mbid);if(ok)$('#res').innerHTML='';else el.removeAttribute('aria-busy');
}
async function pickId(id){
  ['srcUrl','pressYear','released','color','relNotes'].forEach(k=>delete draft[k]);
  const msg=$('#mqMsg');msg.textContent='Baskı bilgileri alınıyor…';
  try{
    const x=await mb(`release/${encodeURIComponent(id)}?inc=artist-credits+labels+recordings+release-groups+genres+tags`);
    setField('artist',(x['artist-credit']||[]).map(a=>a.name+(a.joinphrase||'')).join(''));
    setField('title',x.title);
    const rg=x['release-group']||{};
    setField('year',(rg['first-release-date']||x.date||'').slice(0,4));
    const lab=(x['label-info']||[])[0]||{};
    setField('label',lab.label&&lab.label.name);setField('catno',lab['catalog-number']);
    setField('country',x.country);
    const fm=[...new Set((x.media||[]).map(m=>m.format).filter(Boolean))];
    setField('format',fm.length?(x.media.length>1?x.media.length+'×':'')+fm.join(', '):'');
    const g=[...(x.genres||[]),...(rg.genres||[])].sort((a,b)=>(b.count||0)-(a.count||0))[0];
    if(g)setField('genre',g.name.replace(/\b\w/g,c=>c.toUpperCase()));
    draft.barcode=draft._scanCode||x.barcode||draft.barcode||'';draft.mbid=id;
    const tracks=(x.media||[]).flatMap(m=>(m.tracks||[]).map(t=>`${t.number||t.position}  ${t.title}${t.length?'  '+mss(t.length):''}`));
    if(tracks.length)setField('tracks',tracks.join('\n'));
    msg.textContent='Bilgiler dolduruldu. Kapak yükleniyor…';
    try{
      let r=await fetch(CAA+encodeURIComponent(id)+'/front-500').catch(()=>null);
      if((!r||!r.ok)&&rg.id)r=await fetch(CAA.replace('/release/','/release-group/')+encodeURIComponent(rg.id)+'/front-500').catch(()=>null);
      if(!r||!r.ok)throw 0;
      const cb=await r.blob();await setCover(cb);
      if(draft._scan){const sid=draft._scan;scanSet(sid,{mbid:id,rg:rg.id||''});shrink(cb,360).then(t=>putCover('scan:'+sid,t)).then(()=>{const u=scanUrls.get(sid);if(u)URL.revokeObjectURL(u);scanUrls.delete(sid);scanSet(sid,{official:true})}).catch(()=>{})}msg.textContent='Hazır. Kondisyon ve fiyatı ekleyip kaydedebilirsin.';
    }catch{
      if(await itCover())msg.textContent='Hazır. Kapağı Apple Music\'ten aldım.';
      else if(draft._photo&&!draft._photoBack){await setCover(draft._photo);msg.textContent='Bilgiler dolduruldu. Kapak olarak çektiğin fotoğrafı koydum.'}
      else msg.textContent='Bilgiler dolduruldu; bu baskının kapağı bulunamadı, fotoğrafını çekebilirsin.'}
    {const q=$('#mq');if(q&&q.value&&!/^\d+$/.test(q.value.trim()))q.value=[draft.artist,draft.title].filter(Boolean).join(' ')}
    buzz();return true;
  }catch(err){msg.textContent=err.message||'Bilgiler alınamadı.';return false}
}

/* ---------- photo: barcode first, then cover text ---------- */
const loaded={};
function loadScript(src){return loaded[src]||(loaded[src]=new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>{delete loaded[src];rej(new Error('Gerekli dosya indirilemedi; internetini kontrol et'))};document.head.appendChild(s)}))}
async function readBarcode(blob){
  await loadScript('vendor/zxing-reader.js');
  const Z=window.ZXingWASM;
  Z.prepareZXingModule({overrides:{locateFile:(p,pre)=>p.endsWith('.wasm')?new URL('vendor/'+p,location.href).href:pre+p},fireImmediately:true});
  const r=await Z.readBarcodes(blob,{tryHarder:true,maxNumberOfSymbols:4});
  const hit=r.map(x=>String(x.text||'').replace(/\D/g,'')).find(t=>t.length>=8&&t.length<=14);
  return hit||'';
}
async function readText(blob,onp){
  await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js');
  const w=await Tesseract.createWorker(['eng','tur'],1,{logger:m=>{if(m.status==='recognizing text')onp(Math.round(m.progress*100))}});
  try{const {data}=await w.recognize(blob);const ws=(data.words||[]).filter(x=>x.confidence>=70).map(x=>x.text);return ws.length||!data.words?(data.words?ws.join(' '):data.text||''):''}finally{w.terminate()}
}
function cleanWords(t){
  const stop=new Set(['THE','AND','STEREO','MONO','RECORDS','RECORD','VINYL','SIDE','LP','RPM','WITH','FEAT','PRESENTS']);
  return [...new Set(t.replace(/[^\p{L}\p{N}' ]+/gu,' ').split(/\s+/).filter(w=>w.length>=3&&/\p{L}/u.test(w)&&!stop.has(w.toUpperCase())))].slice(0,10);
}
/* cover / label recognition through the plak-tani function (Gemini). Silent fallback to OCR when unavailable. */
async function aiFind(img,mode,code){
  if(!cloud.sb)return{err:'Tanıma servisi ayarlı değil.'};
  try{
    if(!cloud.user){const {data}=await cloud.sb.auth.getSession();
      if(!(data&&data.session)){const {error}=await cloud.sb.auth.signInAnonymously();if(error)return{err:/disabled|not enabled/i.test(error.message)?'Hesapsız tanıma kapalı (Supabase\'de misafir girişi açılmalı).':'Tanıma servisine bağlanılamadı.'}}}
    const data=img?await b64(await shrink(img,1024)):'';
    const r=await Promise.race([cloud.sb.functions.invoke('plak-tani',{body:img?{image:data,mode,barcode:code||''}:{barcode:code,mode}}),new Promise(res=>setTimeout(()=>res({error:{message:'timeout'}}),img?25000:50000))]);
    if(r.error){const st=r.error.context&&r.error.context.status;let code='',det='';try{const j=await r.error.context.json();code=j.error||'';det=j.detail||''}catch{}
      const why=st===404?'tanıma servisi kurulu değil':st===401?'giriş doğrulanamadı':code==='nokey'?'GEMINI_API_KEY eklenmemiş':code==='daily'?'bugünlük tanıma hakkın doldu, yarın tekrar dene':code==='limit'||st===429?'Gemini\'nin ücretsiz kotası şu an dolu (dakikalık ya da günlük), biraz sonra tekrar dene':r.error.message==='timeout'?'yanıt gelmedi':/ 404 /.test(det)&&!/ (400|403|500|503) /.test(det)?'Gemini modelleri bu anahtarda açık değil':det?'Gemini hata verdi ('+det.split(' | ')[0].slice(0,140)+')':`hata ${st||''} ${code}`.trim();
      if(det)console.warn('plak-tani',det);
      return{err:'Tanıma servisi çalışmadı: '+why+'.'}}
    if(!r.data||r.data.error)return{err:'Tanıma servisi çalışmadı: '+((r.data&&r.data.error)||'boş yanıt')+'.'};
    return r.data;
  }catch(e){return{err:'Tanıma servisine ulaşılamadı.'}}
}
const norm=x=>String(x||'').toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function sure(ai,list){if(!list.length||(ai.confidence||0)<0.6)return false;const t=list[0],ta=norm(t.title),at=norm((t['artist-credit']||[]).map(a=>a.name).join(' '));return !!ai.title&&(ta.includes(norm(ai.title))||norm(ai.title).includes(ta))&&(!ai.artist||at.includes(norm(ai.artist).split(' ')[0]))}
async function byFields(o){
  const q=(k,v)=>v?`${k}:"${luq(v)}"`:'';const v='format:*vinyl*';
  const tries=[];
  if(o.catno)tries.push([q('catno',o.catno),q('artist',o.artist)].filter(Boolean).join(' AND '));
  if(o.title&&o.artist)tries.push(`${q('release',o.title)} AND ${q('artist',o.artist)} AND ${v}`,`${q('release',o.title)} AND ${q('artist',o.artist)}`);
  for(const t of tries){const j=await mb('release?limit=25&query='+encodeURIComponent(t)).catch(()=>({}));if((j.releases||[]).length)return j.releases}
  return o.artist||o.title?byText(`${o.artist} ${o.title}`):[];
}
async function photoFind(file,opt={}){
  const msg=$('#mqMsg'),res=$('#res');res.innerHTML='';
  let small;try{small=await shrink(file,1600)}catch(e){msg.textContent=e.message;return}
  const sid=await scanAdd(small,opt.noCover?'label':'cover');draft._scan=sid;
  try{return await photoFind2(small,opt,msg,res)}finally{const got=!!(draft.title&&draft.artist);scanSet(sid,got?{st:'bulundu',title:draft.title,artist:draft.artist,cid:draft.id}:{st:$('#res')&&$('#res').children.length?'aday':'bulunamadı',q:($('#mq')&&$('#mq').value)||''})}
}
async function photoFind2(small,opt,msg,res){
  let aiErr='';
  draft._photo=await shrink(small,1000).catch(()=>small);draft._photoBack=!!opt.noCover;
  if(!opt.noCover)$('#pv').innerHTML=cover(draft,URL.createObjectURL(small));
  if(!navigator.onLine){msg.textContent='Fotoğrafla bulmak için internet gerekiyor. Fotoğrafı kapak olarak koydum.';if(!opt.noCover)await setCover(draft._photo);return}
  try{
    msg.textContent='Barkod aranıyor…';
    const code=await readBarcode(small).catch(()=>'');
    draft._scanCode=code||'';
    if(code){
      draft._photoBack=true;$('#pv').innerHTML=cover(draft);
      msg.textContent=`Barkod okundu (${code}). Baskı aranıyor…`;
      {const m=bcGet(code);if(m&&state.recs.some(r=>r.mbid===m)){draft.barcode=code;await pickId(m);msg.textContent='Bu barkodu daha önce eklemiştin; aynı baskıyı getirdim.';return}}
      // ask the free database and the big archive at the same time; the first exact hit wins
      const mbP=byBarcode(code).catch(()=>[]),arcP=aiFind(null,'arsiv',code).then(a=>a&&!a.err&&a.title?a:null).catch(()=>null);
      const first=await new Promise(res=>{let n=2;const done=v=>{if(v)res(v);else if(--n===0)res(null)};mbP.then(l=>done(l.length?{mb:l}:null));arcP.then(x=>done(x?{arc:x}:null))});
      if(first&&first.mb){const list=first.mb;if(list.length>1)showList(list.slice(1));draft.barcode=code;await pickId(list[0].id);if(list.length>1)msg.textContent+=' Aynı barkodlu başka baskılar aşağıda; seninki farklıysa dokun.';return}
      draft.barcode=code;
      if(first&&first.arc){const ai=first.arc;
        // exact barcode hit in the big record archive: fill at once, look for matching editions afterwards
        ['artist','title','year','label','catno','genre','tracks','country','format'].forEach(k=>ai[k]&&setField(k,ai[k]));draft.srcUrl=ai.src_url||'https://www.discogs.com';if(ai.press_year&&ai.press_year!==ai.year)draft.pressYear=ai.press_year;if(ai.released)draft.released=ai.released;if(ai.color)draft.vcolor=ai.color;if(ai.rel_notes)draft.relNotes=ai.rel_notes;
        $('#mq').value=[ai.artist,ai.title].filter(Boolean).join(' ');
        msg.innerHTML=esc(`Barkod plak arşivinde bulundu: ${ai.artist?ai.artist+' · ':''}${ai.title}${ai.year?' ('+ai.year+(ai.press_year&&ai.press_year!==ai.year?', bu baskı '+ai.press_year:'')+')':''}. `)+SRCNOTE(draft.srcUrl);
        // archive images are often photos taken by users: prefer Apple's official artwork when it exists
        if(!(await itCover().catch(()=>false))&&ai.cover){try{await setCover(await (await fetch(ai.cover)).blob())}catch{}}
        byFields(ai).then(l=>{if(l.length&&!(draft.mbid))showList(l.slice(0,9))}).catch(()=>{});
        return}
      msg.textContent=`Barkod (${code}) kayıtlarda yok. İnternette aranıyor…`;
      let ai=await aiFind(null,'web',code);const g=ai&&ai.err?ai.err.replace(/\.$/,''):(ai&&ai.title?'':'Google\'da da bulunamadı');
      if(!ai||ai.err||!ai.title){msg.textContent=`Barkod (${code}): ${g}. Arka kapaktaki yazılardan tanınıyor…`;const a2=await aiFind(small,'back',code);
        if(a2&&!a2.err&&a2.title)ai=a2;else{ai={err:`${g}; arka kapaktan da tanınamadı${a2&&a2.err?' ('+a2.err.replace(/\.$/,'')+')':''}`}}}
      if(ai&&!ai.err&&(ai.title||ai.catno)){
        const list=await byFields(ai).catch(()=>[]);
        $('#mq').value=[ai.artist,ai.title].filter(Boolean).join(' ');
        const hit=list.find(r=>bcMatch(r,code));
        if(hit){showList(list.filter(r=>r!==hit).slice(0,9));await pickId(hit.id);draft.barcode=code;$('#mq').value=[draft.artist,draft.title].filter(Boolean).join(' ');msg.textContent=`Barkod ${draft.artist?draft.artist+' · ':''}${draft.title} baskısıyla eşleşti. Baskın farklıysa aşağıdan seç.`;return}
        // AI guesses are never filled in by themselves: the barcode did not match any printed edition
        if(list.length){showList(list.slice(0,10));msg.textContent=`${ai.artist?ai.artist+' · ':''}${ai.title} olabilir ama barkod bu baskılarla eşleşmedi, emin değilim. Seninkiyse dokun; değilse ön kapağı çek.`;return}
        msg.textContent=`İnternete göre ${ai.artist?ai.artist+' · ':''}${ai.title} olabilir ama doğrulayamadım. Doğruysa yukarıdan ara; değilse ön kapağı çek.`;return;
      }
      $('#mq').value=code;msg.textContent=`Barkod (${code}) kayıtlarda yok. ${ai&&ai.err?ai.err.charAt(0).toUpperCase()+ai.err.slice(1)+'. ':''}Şimdi ön kapağı çek, kapaktan tanıyayım.`;return;
    }
    aiErr='';
    {
      msg.textContent=opt.noCover?'Etiket tanınıyor…':'Kapak tanınıyor…';
      const ai=await aiFind(small,opt.noCover?'label':'cover');
      if(ai&&ai.err)aiErr=ai.err;
      else if(ai&&!(ai.title||ai.catno||ai.barcode))aiErr='Kapak tanınamadı.';
      if(ai&&!ai.err&&(ai.title||ai.catno||ai.barcode)){
        let list=ai.barcode?await byBarcode(ai.barcode).catch(()=>[]):[];
        if(!list.length)list=await byFields(ai);
        $('#mq').value=[ai.artist,ai.title].filter(Boolean).join(' ');
        if(list.length&&sure(ai,list)){showList(list.slice(1,10));await pickId(list[0].id);msg.textContent=`${ai.artist?ai.artist+' · ':''}${ai.title} bulundu. Baskın farklıysa aşağıdan seç.`;return}
        if(list.length){showList(list.slice(0,10));msg.textContent=`${ai.artist?ai.artist+' · ':''}${ai.title} olabilir ama emin değilim. Seninkine dokun.`;return}
        ['artist','title','year'].forEach(k=>ai[k]&&setField(k,ai[k]));
        msg.textContent=`${ai.artist?ai.artist+' · ':''}${ai.title} olarak tanındı ama kayıtlı baskı bulunamadı. Bilgileri forma yazdım.`;return;
      }
    }
    msg.textContent=(aiErr?aiErr+' ':'')+'Kapaktaki yazı okunuyor…';
    const text=await readText(small,p=>{msg.textContent=(aiErr?aiErr+' ':'')+`Kapaktaki yazı okunuyor… %${p}`});
    const words=cleanWords(text);
    if(words.length<2){msg.textContent=(aiErr?aiErr+' ':'')+'Kapakta güvenilir okunan yazı yok. Barkodu çek ya da adını yaz.';return}
    $('#mq').value=words.join(' ');
    msg.textContent='Okunan yazıyla aranıyor…';
    const list=await byText(words.join(' '));
    if(!list.length){msg.textContent='Eşleşen plak bulunamadı. Arama kutusundaki yazıyı düzeltip Ara\'ya bas.';return}
    const top=list[0],second=list[1];
    if((top.score||0)>=95&&(!second||(second.score||0)<top.score)){showList(list.slice(1,8));await pickId(top.id);msg.textContent+=' Yanlışsa aşağıdan doğrusunu seç.';return}
    showList(list);msg.textContent='Kapaktan bulunan olası plaklar. Seninkine dokun.';
  }catch(err){msg.textContent=(aiErr?aiErr+' ':'')+(err.message||'Fotoğraftan bulunamadı.')}
}

/* ---------- backup / restore / CSV ---------- */
const b64=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});
async function backup(){
  toast('Yedek hazırlanıyor…');
  const covers={};
  for(const r of state.recs)if(r.hasCover){const b=await getCover(r.id).catch(()=>null);if(b)covers[r.id]=await b64(b)}
  const data=JSON.stringify({app:'plak-rafim',version:1,date:new Date().toISOString(),records:state.recs,covers});
  const d=new Date(),name=`plak-yedek-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.json`;
  const file=new File([data],name,{type:'application/json'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'Plak yedeği'});return}catch(e){if(e.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
}
$('#bak').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
    const j=JSON.parse(await file.text());if(j.app!=='plak-rafim'||!Array.isArray(j.records))throw new Error('Bu bir BuPlak yedeği değil');
    let n=0;
    for(const r of j.records){
      if(!r||typeof r.id!=='string'||!r.artist||!r.title)continue;
      const c=j.covers&&j.covers[r.id];
      if(c&&/^data:image\//.test(c)){const b=await (await fetch(c)).blob();await putCover(r.id,b);r.hasCover=true;urls.delete(r.id)}
      await putRec(r);n++;
    }
    await load();toast(`${n} plak geri yüklendi`);pushAll();
  }catch(err){toast(err.message||'Yedek okunamadı')}
});
function parseCSV(t){const out=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===','){row.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(f);out.push(row);row=[];f=''}else f+=c}if(f||row.length){row.push(f);out.push(row)}return out.filter(r=>r.some(Boolean))}
$('#csv').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const rows=parseCSV(await file.text());if(rows.length<2)return toast('CSV boş görünüyor');
  const h=rows[0].map(s=>s.trim().toLowerCase()),ix=n=>h.findIndex(x=>x===n);
  const A=ix('artist'),T=ix('title');if(A<0||T<0)return toast('CSV dosyasında Artist ve Title sütunları bulunamadı');
  const g=n=>{const k=ix(n);return r=>k<0?'':(r[k]||'').trim()};
  const lab=g('label'),cat=g('catalog#'),fmt=g('format'),rel=g('released'),rid=g('release_id'),mc=g('collection media condition'),sc=g('collection sleeve condition'),nt=g('collection notes'),da=g('date added');
  const cc=s=>(s.match(/\((M|NM|VG\+|VG|G\+|G|F|P)\)/)||[])[1]||'';
  const have=new Set(state.recs.map(r=>r.extId).filter(Boolean));let n=0;
  for(const r of rows.slice(1)){
    const xid=rid(r);if(xid&&have.has(xid))continue;
    const rec={id:xid?'x'+xid:newId(),extId:xid,artist:(r[A]||'').replace(/\s\(\d+\)$/,'').trim(),title:(r[T]||'').trim(),label:lab(r),catno:cat(r),format:fmt(r),year:(rel(r).match(/\d{4}/)||[''])[0],cond:cc(mc(r)),sleeve:cc(sc(r)),notes:nt(r),added:Date.parse(da(r))||Date.now()-n};
    if(!rec.artist||!rec.title)continue;
    await putRec(rec);n++;
  }
  await load();toast(n?`${n} plak içe aktarıldı`:'Yeni plak bulunamadı');pushAll();
});

/* ---------- cloud: account, sync, friends (Supabase) ---------- */
const CFG=window.PLAK_CFG||{};
const cloud={sb:null,user:null,profile:null,friends:[]};
const cur=()=>state.friend?state.friend.recs:state.recs;
function cloudOn(){return !!(CFG.url&&CFG.key&&window.supabase)}
function initCloud(){
  if(!cloudOn())return;
  cloud.sb=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:true,autoRefreshToken:true}});
  cloud.sb.auth.onAuthStateChange((ev,session)=>{
    let u=session&&session.user||null;cloud.anon=!!(u&&u.is_anonymous);if(cloud.anon)u=null; // background guest session for cover recognition only
    const changed=(u&&u.id)!==(cloud.user&&cloud.user.id);
    cloud.user=u;if(u)hideWelcome();if(changed&&u)setTimeout(afterLogin,0);if(!u){cloud.profile=null;cloud.friends=[];cloud.reqs=[];cloud.sent=[];reqDot();state.friend=null;render()}
  });
}
let signing=false;
async function afterLogin(){
  if(signing||!cloud.user)return;
  try{
    const {data}=await cloud.sb.from('profiles').select('*').eq('id',cloud.user.id).maybeSingle();
    cloud.profile=data||null;
    if(!cloud.profile){openAccount();return}
    await pullOwn();await pushAll();await loadFriends();render();
  }catch(e){toast('Hesaba bağlanılamadı')}
}
const pub=path=>cloud.sb.storage.from('covers').getPublicUrl(path).data.publicUrl;
function clean(rec){const {hasCover,_blob,_preview,synced,_vct,...d}=rec;return d}
async function pushRec(rec){
  if(!cloud.user||!cloud.profile)return;
  let cover_path=rec.coverPath||null;
  if(rec.hasCover&&!rec.coverPath){
    const b=await getCover(rec.id).catch(()=>null);
    if(b){const p=`${cloud.user.id}/${rec.id}.jpg`;const {error}=await cloud.sb.storage.from('covers').upload(p,b,{upsert:true,contentType:'image/jpeg'});if(!error){cover_path=p;rec.coverPath=p;await putRec(rec)}}
  }
  const {error:ue}=await cloud.sb.from('records').upsert({user_id:cloud.user.id,id:rec.id,data:{...clean(rec),price:rec.price??null,from:rec.from??null,notes:rec.notes??null},cover_path,updated_at:new Date(rec.updated||rec.added||Date.now()).toISOString()});
  if(!ue&&!rec.synced){rec.synced=1;await putRec(rec).catch(()=>{})}
}
async function pushAll(){for(const r of state.recs){try{await pushRec(r)}catch{}}}
/* covers that never arrived (saved before the cover finished loading, or a slow archive): look again in the background,
   archive by edition → archive by album → Apple Music artwork; tried once per record per app session */
const coverTried=new Set();let coverFixing=false;
async function findCover(r){
  const blob=async u=>{try{const res=await Promise.race([fetch(u),new Promise((_,no)=>setTimeout(()=>no(0),15000))]);if(res.ok){const b=await res.blob();if(b.size>2000&&/^image\//i.test(b.type||'image/jpeg'))return b}}catch{}return null};
  if(r.mbid){let b=await blob(CAA+encodeURIComponent(r.mbid)+'/front-500');if(b)return {b};
    try{const x=await mb(`release/${encodeURIComponent(r.mbid)}?inc=release-groups`),rg=x['release-group']&&x['release-group'].id;if(rg){b=await blob(CAA.replace('/release/','/release-group/')+encodeURIComponent(rg)+'/front-500');if(b)return {b}}}catch{}}
  const A=nrm(r.artist),T=nrm(r.title);if(!A||!T)return null;
  for(const c of['tr','us']){let j;try{j=await itj(`https://itunes.apple.com/search?term=${encodeURIComponent(r.artist+' '+r.title)}&entity=album&limit=15&country=${c}`)}catch{continue}
    const l=(j.results||[]).filter(x=>{const a=nrm(x.artistName);return a&&(a.includes(A)||A.includes(a))});
    const hit=l.find(x=>nrm(x.collectionName)===T)||l.find(x=>nrm(x.collectionName).startsWith(T));
    if(hit&&hit.artworkUrl100){const u=String(hit.artworkUrl100).replace(/\/\d+x\d+bb\./,'/1000x1000bb.');const b=await blob(u);return b?{b}:{u}}}
  return null}
async function fixCovers(){
  if(coverFixing||!navigator.onLine)return;coverFixing=true;
  try{for(const r of state.recs.filter(r=>!r.hasCover&&!r.coverPath&&!(r.coverUrl&&/^https:\/\//.test(r.coverUrl))&&!coverTried.has(r.id))){
    coverTried.add(r.id);const f=await findCover(r).catch(()=>null);if(!f)continue;
    const cur=state.recs.find(x=>x.id===r.id);if(!cur||cur.hasCover||cur.coverPath)continue;
    if(f.b){await putCover(cur.id,f.b);cur.hasCover=true;delete cur.coverUrl;try{cur.color=await avgColor(f.b)}catch{}if(urls.has(cur.id))URL.revokeObjectURL(urls.get(cur.id));urls.set(cur.id,URL.createObjectURL(f.b))}
    else cur.coverUrl=f.u;
    cur.updated=Date.now();await putRec(cur);render();pushRec(cur).catch(()=>{})}}
  finally{coverFixing=false}}
async function delRemote(id){if(!cloud.user)return;try{await cloud.sb.from('records').delete().eq('user_id',cloud.user.id).eq('id',id);await cloud.sb.storage.from('covers').remove([`${cloud.user.id}/${id}.jpg`])}catch{}}
async function pullOwn(){
  const {data,error}=await cloud.sb.from('records').select('*').eq('user_id',cloud.user.id);if(error)return;
  const pv=new Map();try{const q=await cloud.sb.from('records_private').select('id,data').eq('user_id',cloud.user.id);(q.data||[]).forEach(x=>pv.set(x.id,x.data||{}))}catch{}
  const mine=new Map(state.recs.map(r=>[r.id,r]));let n=0;
  for(const row of data){
    const l=mine.get(row.id),rt=Date.parse(row.updated_at)||0;
    if(l&&(l.updated||l.added||0)>=rt){if(row.cover_path&&!l.hasCover&&!l.coverUrl){l.coverUrl=pub(row.cover_path);l.coverPath=row.cover_path;await putRec(l);n++}continue}
    const r={...row.data,...(pv.get(row.id)||{}),id:row.id,synced:1,coverPath:row.cover_path||undefined,hasCover:l?l.hasCover:false};
    if(row.cover_path&&!r.hasCover)r.coverUrl=pub(row.cover_path);
    await putRec(r);n++;
  }
  // records this account synced before but that are gone from the cloud were deleted on another device
  {const ids=new Set(data.map(x=>x.id)),gone=state.recs.filter(r=>r.synced&&!ids.has(r.id));
   if(gone.length&&(data.length||gone.length<3))for(const r of gone){await delRec(r.id).catch(()=>{});await delCover(r.id).catch(()=>{});n++}}
  if(n)await load();
}
async function loadFriends(){
  const me=cloud.user.id;
  const {data:fr}=await cloud.sb.from('friends').select('follower,followee,approved').or(`follower.eq.${me},followee.eq.${me}`);
  const other=x=>x.follower===me?x.followee:x.follower,st=new Map(),rank={ok:3,req:2,sent:1};
  (fr||[]).forEach(x=>{const o=other(x),v=x.approved?'ok':x.follower===me?'sent':'req';if(!st.has(o)||rank[v]>rank[st.get(o)])st.set(o,v)});
  const ids=[...st.keys()];
  if(!ids.length){cloud.friends=[];cloud.reqs=[];cloud.sent=[];cloud.feed=[];reqDot();return}
  const {data:ps}=await cloud.sb.from('profiles').select('id,username,display_name').in('id',ids);
  const ok=ids.filter(i=>st.get(i)==='ok');
  const {data:cnt}=ok.length?await cloud.sb.from('records').select('user_id,id,cover_path,updated_at,artist:data->>artist,title:data->>title,curl:data->>coverUrl,added:data->>added,want:data->>want').in('user_id',ok):{data:[]};
  const c={},rec={};(cnt||[]).forEach(x=>{if(x.want==='true')return;c[x.user_id]=(c[x.user_id]||0)+1;const t=+x.added||Date.parse(x.updated_at)||0,u=x.cover_path?pub(x.cover_path):(/^https:\/\//.test(x.curl||'')?x.curl:'');(rec[x.user_id]=rec[x.user_id]||[]).push({id:x.id,artist:x.artist||'',title:x.title||'',t,u})});
  Object.values(rec).forEach(l=>l.sort((a,b)=>b.t-a.t));
  const all=(ps||[]).map(p=>({...p,count:c[p.id]||0,st:st.get(p.id),last:(rec[p.id]||[]).slice(0,3)})).sort((a,b)=>a.username.localeCompare(b.username));
  cloud.feed=all.filter(x=>x.st==='ok').flatMap(x=>(rec[x.id]||[]).slice(0,6).map(r=>({...r,who:x}))).sort((a,b)=>b.t-a.t).slice(0,8);
  cloud.friends=all.filter(x=>x.st==='ok');cloud.reqs=all.filter(x=>x.st==='req');cloud.sent=all.filter(x=>x.st==='sent');reqDot();
}
function reqDot(){const b=$('#frBtn');if(b)b.classList.toggle('rq',!!(cloud.reqs&&cloud.reqs.length))}
async function unfriend(id){const me=cloud.user.id;await cloud.sb.from('friends').delete().eq('follower',id).eq('followee',me);await cloud.sb.from('friends').delete().eq('follower',me).eq('followee',id)}
async function openFriendShelf(f){
  toast(`@${f.username} rafı açılıyor…`);
  const {data,error}=await cloud.sb.from('records').select('*').eq('user_id',f.id);
  if(error){toast('Raf açılamadı');return}
  state.friend={...f,recs:data.map(row=>({...row.data,id:'f_'+row.id,coverUrl:row.cover_path?pub(row.cover_path):row.data.coverUrl,hasCover:false}))};
  state.q='';$('#q').value='';render();const v=$('#view');v.classList.remove('swap');void v.offsetWidth;v.classList.add('swap');
}
function closeFriendShelf(){state.friend=null;render()}

/* account sheet */
const OAUTH={google:{t:'Google ile devam et',i:'<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9l3.7-2.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>'},};
function oauthBtns(){const ps=(CFG.oauth||[]).filter(p=>OAUTH[p]);if(!ps.length)return'';return`<div class="oauth">${ps.map(p=>`<button type="button" class="obtn ${p}" data-oauth="${p}">${OAUTH[p].i}<span>${OAUTH[p].t}</span></button>`).join('')}<div class="or"><span>ya da e-postayla</span></div></div>`}
const CAP=window.Capacitor,NATIVE=!!(CAP&&CAP.isNativePlatform&&CAP.isNativePlatform()),capP=n=>NATIVE&&CAP.Plugins&&CAP.Plugins[n];
// inside the iPhone app Google refuses embedded sign-in: open it in Safari's secure sheet and come back via buplak://auth
if(capP('App'))capP('App').addListener('appUrlOpen',async({url})=>{
  if(!url||!url.startsWith('buplak://auth'))return;try{capP('Browser')&&capP('Browser').close()}catch{}
  const q=new URLSearchParams((url.split('#')[1]||'')+'&'+((url.split('?')[1]||'').split('#')[0]));
  try{if(q.get('access_token'))await cloud.sb.auth.setSession({access_token:q.get('access_token'),refresh_token:q.get('refresh_token')});
    else if(q.get('code'))await cloud.sb.auth.exchangeCodeForSession(q.get('code'));
    else if(q.get('error_description'))toast(q.get('error_description'))}catch(e){toast('Giriş tamamlanamadı: '+(e.message||e))}});
async function oauth(p){try{
  if(capP('Browser')){const {data,error}=await cloud.sb.auth.signInWithOAuth({provider:p,options:{redirectTo:'buplak://auth',skipBrowserRedirect:true}});if(error)throw error;await capP('Browser').open({url:data.url,presentationStyle:'popover'});return}
  const {error}=await cloud.sb.auth.signInWithOAuth({provider:p,options:{redirectTo:location.origin+location.pathname}});if(error)throw error}catch(e){const m=$('#amsg');if(m)m.textContent='Giriş başlatılamadı: '+(e.message||e)}}
const ACCLOGO='<div class="acc-logo"><svg class="lmark al" viewBox="88 148 336 216" aria-hidden="true"><rect class="b1" x="88" y="148" width="25.5" height="216"/><rect class="b2" x="125" y="148" width="26" height="216"/><rect class="b3" x="162" y="148" width="26" height="216"/><rect class="sq" x="208" y="148" width="215.5" height="216"/><circle class="ho" cx="315" cy="256" r="62"/><circle class="dt" cx="315" cy="256" r="25.7"/></svg><b>BuPlak</b></div>';
function ago(t){const m=Math.round((Date.now()-t)/6e4);if(m<2)return 'az önce';if(m<60)return m+' dk önce';const h=Math.round(m/60);if(h<24)return h+' saat önce';const d=Math.round(h/24);if(d<7)return d+' gün önce';return new Date(t).toLocaleDateString('tr-TR',{day:'numeric',month:'short'})}
function openAccount(mode){
  const f=$('#acct');
  if(!cloudOn()){f.innerHTML=`<div class="nav"><button class="ic" type="button" data-act="close" aria-label="Kapat">${I.down}</button><span class="t">Hesap</span><span style="width:44px"></span></div><div class="scroll"><div class="empty" style="padding-top:40px"><h2>Henüz bağlı değil</h2><p>Arkadaş özelliği kuruluyor. Kurulum bitince burada giriş yapabileceksin.</p></div></div>`;f.showModal();return}
  if(!cloud.user){
    const up=mode!=='in';
    f.innerHTML=`<form id="af" novalidate style="display:contents"><div class="nav"><button class="ic" type="button" data-act="close" aria-label="Kapat">${I.down}</button><span class="t">${up?'Hesap aç':'Giriş yap'}</span><span style="width:44px"></span></div>
    <div class="scroll"><div class="acc-hero">${ACCLOGO}<h2>${up?'Rafını arkadaşlarınla paylaş':'Tekrar hoş geldin'}</h2><p>${up?'Hesap açınca plakların hesabına kaydedilir, arkadaşlarını ekleyip raflarını gezebilirsin.':'E-posta ve şifrenle gir, rafın geri gelsin.'}</p></div>
    ${oauthBtns()}
    <div class="fg">${up?'<div class="fr"><label for="a-u">Kullanıcı adı</label><input id="a-u" name="u" autocomplete="username" autocapitalize="none" placeholder="burak" required></div>':''}
    <div class="fr"><label for="a-e">E-posta</label><input id="a-e" name="e" type="email" autocomplete="email" autocapitalize="none" placeholder="ad@ornek.com" required></div>
    <div class="fr"><label for="a-p">Şifre</label><input id="a-p" name="p" type="password" autocomplete="${up?'new-password':'current-password'}" placeholder="En az 6 karakter" required></div></div>
    <p class="msg" id="amsg"></p>
    <div style="text-align:center;margin-top:18px"><button class="pbtn" type="submit">${up?'Hesap aç':'Giriş yap'}</button><button class="tbtn" type="button" data-mode="${up?'in':'up'}">${up?'Zaten hesabım var':'Yeni hesap aç'}</button></div>
    <p class="legal">Devam edersen <a href="gizlilik.html" target="_blank" rel="noopener">Gizlilik ve KVKK notunu</a> okumuş sayılırsın.</p></div></form>`;
  }else if(!cloud.profile){
    f.innerHTML=`<form id="pf" novalidate style="display:contents"><div class="nav"><span style="width:44px"></span><span class="t">Kullanıcı adı</span><span style="width:44px"></span></div><div class="scroll"><div class="acc-hero"><h2>Bir kullanıcı adı seç</h2><p>Arkadaşların seni bu adla bulacak.</p></div><div class="fg"><div class="fr"><label for="p-u">Kullanıcı adı</label><input id="p-u" name="u" autocapitalize="none" placeholder="burak" required></div></div><p class="msg" id="amsg"></p><div style="text-align:center;margin-top:18px"><button class="pbtn" type="submit">Devam</button></div></div></form>`;
  }else{
    f.innerHTML=`<div class="nav"><button class="ic" type="button" data-act="close" aria-label="Kapat">${I.down}</button><span class="t">Arkadaşlar</span><span style="width:44px"></span></div>
    <div class="scroll fscr">${(cloud.reqs||[]).length?`<div class="fg"><h4>İstekler</h4>${cloud.reqs.map(x=>`<div class="frow frq"><span class="av s">${esc(x.username.slice(0,1).toUpperCase())}</span><span><b>@${esc(x.username)}</b><small>Arkadaş olmak istiyor</small></span><button type="button" class="fbt no" data-fno="${esc(x.id)}">Sil</button><button type="button" class="fbt ok" data-fok="${esc(x.id)}">Onayla</button></div>`).join('')}</div>`:''}
    ${(cloud.feed||[]).length?`<div class="fg"><h4>Son eklenenler</h4><div class="feed">${cloud.feed.map(r=>`<button type="button" class="fdi" data-fid="${esc(r.who.id)}">${r.u?`<img src="${esc(r.u)}" alt="" loading="lazy">`:`<i style="background:hsl(${hash(r.artist+r.title)%360} 35% 45%)"></i>`}<span><b>${esc(r.title)}</b><em>${esc(r.artist)}</em><small>@${esc(r.who.username)}${r.t?' · '+ago(r.t):''}</small></span></button>`).join('')}</div></div>`:''}
    <div class="fg"><h4>Arkadaşlar</h4>${cloud.friends.length||(cloud.sent||[]).length?cloud.friends.map(x=>`<button class="frow frc" type="button" data-fid="${esc(x.id)}"><span class="av s">${esc(x.username.slice(0,1).toUpperCase())}</span><span><b>@${esc(x.username)}</b><small>${x.count} plak</small></span><span class="frcs">${(x.last||[]).map(r=>r.u?`<img src="${esc(r.u)}" alt="" loading="lazy">`:`<i style="background:hsl(${hash(r.artist+r.title)%360} 35% 45%)"></i>`).join('')}</span></button>`).join('')+(cloud.sent||[]).map(x=>`<div class="frow frq"><span class="av s">${esc(x.username.slice(0,1).toUpperCase())}</span><span><b>@${esc(x.username)}</b><small>İstek gönderildi</small></span><button type="button" class="fbt no" data-fno="${esc(x.id)}">Geri al</button></div>`).join(''):'<p class="msg" style="text-align:left;margin:10px 0 0">Henüz arkadaşın yok. Arkadaşına uygulamanın linkini at, hesap açınca kullanıcı adını buraya yaz. O onaylayınca birbirinizin rafını görürsünüz.</p>'}</div>
    <div class="fg"><h4>Arkadaş ekle</h4><form id="ff2" class="fsr" style="margin:0" novalidate><label>${I.plus}<input id="fu" placeholder="Kullanıcı adı" autocapitalize="none" autocomplete="off" enterkeyhint="go"></label></form><p class="msg" id="fmsg" style="text-align:left;margin:8px 0 0"></p></div>
    ${cloud.friends.length?'<p class="msg" style="text-align:left;margin:14px 0 0">Rafını yalnızca onayladığın arkadaşların görür. Fiyat, not ve nereden bilgisi sadece sana açıktır.</p>':''}
</div>`;
  }
  tabOpen(f);requestAnimationFrame(()=>fitMarks(f));
}
$('#acct').addEventListener('click',async e=>{
  const f=$('#acct');const b=e.target.closest('[data-act]');
  if(b&&b.dataset.act==='close')return sheetClose(f);
  if(b&&b.dataset.act==='logout'){await cloud.sb.auth.signOut();sheetClose(f);toast('Çıkış yapıldı');return}
  const o=e.target.closest('[data-oauth]');if(o){oauth(o.dataset.oauth);return}
  if(b&&b.dataset.act==='wipe'){if(!confirmWipe){confirmWipe=true;b.textContent='Emin misin? Tekrar bas';setTimeout(()=>{confirmWipe=false;if(b.isConnected)b.textContent='Hesabımı ve verilerimi sil'},4000);return}await wipeAccount();sheetClose(f);return}
  const m=e.target.closest('[data-mode]');if(m){openAccount(m.dataset.mode);return}
  const ok=e.target.closest('[data-fok]');if(ok){ok.disabled=true;const {error}=await cloud.sb.from('friends').update({approved:true}).eq('follower',ok.dataset.fok).eq('followee',cloud.user.id);toast(error?'Onaylanamadı':'Artık arkadaşsınız');if(!error)buzz();await loadFriends();openAccount();return}
  const no=e.target.closest('[data-fno]');if(no){no.disabled=true;await unfriend(no.dataset.fno).catch(()=>{});await loadFriends();openAccount();return}
  const fr=e.target.closest('[data-fid]');if(fr){const x=cloud.friends.find(y=>y.id===fr.dataset.fid);sheetClose(f);if(x)openFriendShelf(x)}
});
let confirmWipe=false;
async function wipeAccount(){
  const id=cloud.user.id;
  try{
    const {data:fs}=await cloud.sb.storage.from('covers').list(id,{limit:1000});
    if(fs&&fs.length)await cloud.sb.storage.from('covers').remove(fs.map(x=>`${id}/${x.name}`));
    await cloud.sb.from('friends').delete().eq('follower',id);
    await cloud.sb.from('records').delete().eq('user_id',id);
    await cloud.sb.from('profiles').delete().eq('id',id);
    const {error}=await cloud.sb.rpc('delete_me');
    await cloud.sb.auth.signOut();
    toast(error?'Verilerin silindi. Plakların bu telefonda duruyor.':'Hesabın silindi. Plakların bu telefonda duruyor.');
  }catch(e){toast('Silinemedi, tekrar dene')}
}
const UN=/^[a-z0-9_.]{3,24}$/;
// "Burak Güney" → "burak_guney": Turkish letters and spaces become allowed characters
const unNorm=v=>String(v||'').trim().replace(/^@/,'').toLocaleLowerCase('tr').replace(/ş/g,'s').replace(/ı/g,'i').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,'_').replace(/[^a-z0-9_.]/g,'');
const dbErr=(e,taken)=>e.code==='23505'?taken:e.code==='42501'||/row-level|permission/i.test(e.message||'')?'İzin yok ('+(e.message||e.code)+'). Biraz sonra tekrar dene; olmazsa çıkış yapıp tekrar gir.':e.code==='23514'?'Kullanıcı adı 3-24 karakter olmalı: harf, rakam, _ ya da .':'Kaydedilemedi ('+(e.message||e.code||'bilinmeyen hata')+')';
$('#acct').addEventListener('submit',async e=>{
  e.preventDefault();const fm=e.target,msg=$('#amsg')||$('#fmsg');
  const btn=fm.querySelector('[type=submit]');btn&&(btn.disabled=true);
  try{
    if(fm.id==='af'){
      const em=fm.e.value.trim(),pw=fm.p.value,un=fm.u?unNorm(fm.u.value):'';
      if(fm.u&&!UN.test(un))throw new Error('Kullanıcı adı 3-24 karakter olmalı: küçük harf, rakam, _ ya da .');
      if(pw.length<6)throw new Error('Şifre en az 6 karakter olmalı');
      if(fm.u){
        const {data:ex}=await cloud.sb.from('profiles').select('id').eq('username',un).maybeSingle().then(r=>r,()=>({data:null}));
        if(ex)throw new Error('Bu kullanıcı adı alınmış, başka bir tane dene');
        signing=true;
        const {data,error}=await cloud.sb.auth.signUp({email:em,password:pw}).finally(()=>setTimeout(()=>signing=false,500));
        if(error)throw new Error(/already/i.test(error.message)?'Bu e-postayla zaten hesap var, giriş yap':error.message);
        if(!data.session)throw new Error('Hesap açıldı ama e-posta onayı açık. Supabase ayarından "Confirm email"i kapatmak gerekiyor.');
        cloud.user=data.user;
        const {error:pe}=await cloud.sb.from('profiles').insert({id:data.user.id,username:un});
        if(pe)throw new Error(dbErr(pe,'Bu kullanıcı adı alınmış, başka bir tane dene'));
        cloud.profile={id:data.user.id,username:un};
        await pushAll();await loadFriends();openAccount();render();toast('Hesabın hazır');
      }else{
        const {error}=await cloud.sb.auth.signInWithPassword({email:em,password:pw});
        if(error)throw new Error(error.message.includes('Invalid')?'E-posta ya da şifre yanlış':error.message);
        sheetClose($('#acct'));toast('Giriş yapıldı');
      }
    }else if(fm.id==='pf'){
      const un=unNorm(fm.u.value);if(!UN.test(un))throw new Error('Kullanıcı adı 3-24 karakter olmalı: harf, rakam, _ ya da .');
      const {data:sd}=await cloud.sb.auth.getSession();const su=sd&&sd.session&&sd.session.user;
      if(!su||su.is_anonymous)throw new Error('Önce giriş yapman gerekiyor. Google ile ya da e-postayla giriş yap, sonra kullanıcı adını seç.');
      const {data:ex}=await cloud.sb.from('profiles').select('id').eq('username',un).maybeSingle().then(r=>r,()=>({data:null}));
      if(ex&&ex.id!==su.id)throw new Error('Bu kullanıcı adı alınmış, başka bir tane dene');
      // upsert: a half-created profile row from an earlier try must not block saving
      const {error}=await cloud.sb.from('profiles').upsert({id:su.id,username:un},{onConflict:'id'});
      if(error)throw new Error(dbErr(error,'Bu kullanıcı adı alınmış, başka bir tane dene'));
      cloud.profile={id:cloud.user.id,username:un};await pullOwn();await pushAll();await loadFriends();openAccount();render();
    }else if(fm.id==='ff2'){
      const un=$('#fu').value.trim().toLowerCase().replace(/^@/,'');if(!un)return;
      if(un===cloud.profile.username)throw new Error('Bu senin kullanıcı adın');
      const {data:p}=await cloud.sb.from('profiles').select('id,username').eq('username',un).maybeSingle();
      if(!p)throw new Error(`@${un} bulunamadı`);
      if((cloud.reqs||[]).some(x=>x.id===p.id)){const {error}=await cloud.sb.from('friends').update({approved:true}).eq('follower',p.id).eq('followee',cloud.user.id);if(error)throw new Error('Onaylanamadı');await loadFriends();openAccount();toast('Artık arkadaşsınız');buzz();return}
      if(cloud.friends.some(x=>x.id===p.id))throw new Error(`@${p.username} zaten arkadaşın`);
      const {error}=await cloud.sb.from('friends').insert({follower:cloud.user.id,followee:p.id});
      if(error&&error.code!=='23505')throw new Error('İstek gönderilemedi');
      await loadFriends();openAccount();toast(`@${p.username} kullanıcısına istek gönderildi`);buzz();
    }
  }catch(err){const t=err.message||'Bir sorun oldu';if(msg)msg.textContent=t;toast(t);btn&&(btn.disabled=false)}
});


// make the BuPlak wordmark's INK exactly as wide as the logo mark above it (measured from the drawn glyphs, not the text box)
let inkM=null;
function inkMetrics(){if(inkM)return inkM;const F=200,c=document.createElement('canvas');c.width=900;c.height=300;const x=c.getContext('2d');x.font=`600 ${F}px Geist`;x.fillStyle='#000';x.textBaseline='alphabetic';
  let px=20;const ls=-.04*F;for(const ch of 'BuPlak'){x.fillText(ch,px,220);px+=x.measureText(ch).width+ls}
  const d=x.getImageData(0,0,c.width,c.height).data;let L=1e9,R=-1;for(let yy=0;yy<c.height;yy++)for(let xx=0;xx<c.width;xx++)if(d[(yy*c.width+xx)*4+3]>40){if(xx<L)L=xx;if(xx>R)R=xx}
  let T=-1;for(let yy=0;yy<c.height&&T<0;yy++)for(let xx=0;xx<c.width;xx++)if(d[(yy*c.width+xx)*4+3]>110){T=yy;break}
  const mt=x.measureText('BuPlak'),asc=mt.fontBoundingBoxAscent||F*.92,dsc=mt.fontBoundingBoxDescent||F*.24;
  // with line-height:1 the baseline sits at half-leading + ascent from the box top
  const base=(F-(asc+dsc))/2+asc;
  if(R<0)return null;inkM={w:(R-L+1)/F,l:(L-20)/F,adv:(px-ls-20)/F,cap:(base-(220-T))/F};return inkM}
async function fitMarks(root){try{await document.fonts.load('600 40px Geist')}catch{}const m=inkMetrics();if(!m)return;
  (root||document).querySelectorAll('.lmark').forEach(sv=>{const box=sv.parentElement,t=box&&[...box.children].find(e=>e!==sv&&/^(SPAN|B|DIV)$/.test(e.tagName));if(!t||!sv.getBoundingClientRect().width)return;
    const W=sv.getBoundingClientRect().width,fs=W/m.w;t.style.fontSize=fs.toFixed(2)+'px';t.style.letterSpacing='-.04em';t.style.fontWeight='600';t.style.whiteSpace='nowrap';t.style.display='block';t.style.lineHeight='1';
    // place the ink exactly under the mark: shift by the left bearing, trim the trailing advance
    t.style.width=(m.w*fs).toFixed(2)+'px';t.style.marginLeft='0';t.style.overflow='visible';t.style.textAlign='left';t.style.alignSelf=getComputedStyle(box).alignItems==='center'?'center':'flex-start';t.style.transform=`translateX(${(-m.l*fs).toFixed(2)}px)`;
    // gap between the mark and the cap height of the wordmark = 15% of the mark's height
    box.style.gap='0';t.style.marginTop=Math.max(0,.15*sv.getBoundingClientRect().height-m.cap*fs).toFixed(2)+'px'})}
// left side bearing of a text's first letter, in px, so its ink can sit exactly on a guide line
function bearing(ch,font){const F=200,c=document.createElement('canvas');c.width=400;c.height=300;const x=c.getContext('2d');x.font=font.replace(/\d+(\.\d+)?px/,F+'px');x.fillText(ch,50,220);const d=x.getImageData(0,0,400,300).data;for(let xx=0;xx<400;xx++)for(let yy=0;yy<300;yy++)if(d[(yy*400+xx)*4+3]>110)return (xx-50)/F;return 0}
/* ---------- welcome ---------- */
const LOGO='<svg viewBox="0 0 40 30"><g fill="currentColor"><rect x="0" y="3" width="4" height="24" opacity=".55"/><rect x="6" y="3" width="4" height="24" opacity=".75"/></g><rect x="13" y="3" width="24" height="24" fill="currentColor"/><circle cx="25" cy="15" r="6" fill="var(--bg)"/><circle cx="25" cy="15" r="2" fill="var(--accent)"/></svg>';
function showWelcome(){
  requestAnimationFrame(()=>fitMarks($('#welcome')));
  const w=$('#welcome');$('#wmark').innerHTML=LOGO;
  const g=cloudOn()&&(CFG.oauth||[]).includes('google');
  $('#wbtn').innerHTML=cloudOn()?`${g?`<button class="wb ghost" type="button" data-w="google">${OAUTH.google.i}<span>Google ile devam et</span></button>`:''}<div class="wrow"><button class="wb solid" type="button" data-w="up">Hesap aç</button><button class="wb ghost" type="button" data-w="in">Giriş yap</button></div><button class="wskip" type="button" data-w="skip">Hesapsız devam et<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>`:`<button class="wb solid" type="button" data-w="skip">Başla</button>`;
  w.classList.remove('gone');requestAnimationFrame(()=>w.hidden=false);
}
function hideWelcome(){const w=$('#welcome');if(w.hidden)return;w.hidden=true;setTimeout(greet,150);try{localStorage.setItem('plak-welcomed','1')}catch{}setTimeout(()=>w.classList.add('gone'),600)}
$('#welcome').addEventListener('click',e=>{const b=e.target.closest('[data-w]');if(!b)return;buzz();if(b.dataset.w==='skip')hideWelcome();else if(b.dataset.w==='google')oauth('google');else openAccount(b.dataset.w)});

/* ---------- events ---------- */
const pop=$('#pop'),menuBtn=$('#menuBtn');
const closePop=()=>{pop.hidden=true;menuBtn.setAttribute('aria-expanded','false')};
function act(a){
  closePop();
  if(a==='mine'){closeFriendShelf();return}
  if(a==='unfilt'){state.filt=null;render();return}
  if(a==='editfolder'&&state.filt&&state.filt.folder){openFolder(state.filt.folder);return}
  if(a==='me'){openMe();return}
  if(a==='acct'){if(cloud.user&&cloud.profile)loadFriends().then(()=>openAccount()).catch(()=>openAccount());else openAccount();return}
  if(a==='add')openForm();else if(a==='motion')toggleMotion();else if(a==='imp')$('#csv').click();else if(a==='backup')backup();else if(a==='restore')$('#bak').click();
}
menuBtn.onclick=e=>{e.stopPropagation();closeV();pop.hidden=!pop.hidden;menuBtn.setAttribute('aria-expanded',String(!pop.hidden))};
document.addEventListener('click',e=>{
  if(e.target.closest('dialog'))return;
  const so=e.target.closest('[data-sort]');if(so){const keep=shelfId();state.sort=so.dataset.sort;closePop();render();requestAnimationFrame(()=>shelfTo(keep,false));return}
  const a=e.target.closest('[data-act]');if(a){act(a.dataset.act);return}
  if(!e.target.closest('.pop'))closePop();
  const b=e.target.closest('#view [data-id]');
  if(b){if(b.classList.contains('sl')&&!b.classList.contains('on')){centerOn(b,true);return}openDet(b.dataset.id);return}
});
document.addEventListener('keydown',e=>{if(state.view==='grid'||state.view==='list'||document.querySelector('dialog[open]')||e.target.matches('input,select,textarea'))return;if(e.key==='ArrowRight'){e.preventDefault();step(1)}if(e.key==='ArrowLeft'){e.preventDefault();step(-1)}});
$('#addBtn').onclick=()=>{buzz();if(document.querySelector('#tara.tab[open]'))return;openTara()};
$('#homeBtn').onclick=()=>{buzz();tabsClose();if(state.friend){act('mine');return}state.list='raf';state.view='crate';const sr=$('#sr');if(sr.classList.contains('on')){sr.classList.remove('on');$('#q').value='';state.q=''}state.filt=null;render();const v=$('#view');v.scrollTo({top:0,behavior:'smooth'});const c=$('#crate'),f=c&&c.querySelector('.sl');if(f)centerOn(f,true)};
$('#frBtn').onclick=()=>{buzz();if(document.querySelector('#acct.tab[open]'))return;act('acct')};
for(const id of ['me','acct','tara'])$('#'+id).addEventListener('close',()=>{$('#'+id).classList.remove('tab');navPaint()});
$('#meBtn').onclick=()=>{buzz();if(document.querySelector('#me.tab[open]'))return;act('me')};
function navPaint(){const tm=document.querySelector('#me.tab[open]'),ta=document.querySelector('#acct.tab[open]');const tt=document.querySelector('#tara.tab[open]');const on=tt?'scan':tm?'me':ta?'friends':state.friend?'friends':'home';document.querySelectorAll('#nav [data-n]').forEach(b=>b.toggleAttribute('aria-current',b.dataset.n===on))}
$('#themeBtn').onclick=()=>{setTheme(isDark()?'light':'dark');buzz()};
$('#searchBtn').onclick=()=>{const sr=$('#sr'),on=!sr.classList.contains('on');sr.classList.toggle('on',on);if(on)$('#q').focus();else{$('#q').value='';state.q='';render()}navPaint()};
let qt;$('#q').oninput=e=>{clearTimeout(qt);qt=setTimeout(()=>{state.q=e.target.value;render()},120)};
const vpop=$('#vpop'),closeV=()=>{vpop.hidden=true;$('#viewBtn').setAttribute('aria-expanded','false')};
$('#viewBtn').onclick=e=>{e.stopPropagation();closePop();if(!vpop.hidden)return closeV();
  vpop.innerHTML=Object.keys(VN).map(k=>`<button type="button" data-vw="${k}" aria-pressed="${k===state.view}">${I[k]}<span>${VN[k]}</span></button>`).join('');
  vpop.hidden=false;$('#viewBtn').setAttribute('aria-expanded','true');buzz()};
vpop.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('[data-vw]');if(!b)return;closeV();if(b.dataset.vw===state.view)return;
  state.view=b.dataset.vw;try{localStorage.setItem('plak-view',state.view)}catch{}buzz();render();const v=$('#view');v.classList.remove('swap');void v.offsetWidth;v.classList.add('swap')});
document.addEventListener('click',e=>{if(!vpop.hidden&&!e.target.closest('#vpop'))closeV()},true);
let rz;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{centerOn(document.querySelector('.sl.on'));requestAnimationFrame(tilt)},120)});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',chrome);

/* ---------- swipe down to close sheets ---------- */
/* Profil and Arkadaşlar open as pages above the bottom bar, which stays usable */
function tabOpen(d){
  const w=$('#welcome');const overWelcome=w&&!w.hidden&&!w.classList.contains('gone');
  if(d.open){navPaint();return}
  if(overWelcome){d.classList.remove('tab');d.showModal();return}
  for(const o of document.querySelectorAll('dialog.sheet.tab[open]'))if(o!==d){o.close();o.classList.remove('tab')}
  d.classList.add('tab');d.show();const ae=document.activeElement;if(ae&&d.contains(ae)&&ae.matches('input,textarea,select'))ae.blur();navPaint();
}
function tabsClose(){for(const o of document.querySelectorAll('dialog.sheet.tab[open]')){o.close()}navPaint()}
function sheetClose(d){
  d.classList.remove('drag');d.style.transform='translateY(100%)';
  setTimeout(()=>{d.close();d.style.transform=''},380);
}
for(const d of document.querySelectorAll('dialog.sheet')){
  let y0=null,x0=0,dy=0,t0=0,ok=false,ax=0;
  d.addEventListener('touchstart',e=>{
    const sc=d.querySelector('.scroll');
    ok=!!e.target.closest('.nav')||(sc&&sc.scrollTop<=0&&!e.target.closest('textarea,input,select,.res'));
    y0=ok?e.touches[0].clientY:null;x0=e.touches[0].clientX;dy=0;t0=Date.now();ax=0;
  },{passive:true});
  d.addEventListener('touchmove',e=>{
    if(y0==null)return;dy=e.touches[0].clientY-y0;
    // decide the axis once: a sideways gesture (detail swipe between records) must never pull the sheet down
    if(!ax){const dx=e.touches[0].clientX-x0;if(Math.abs(dx)<8&&Math.abs(dy)<8)return;ax=Math.abs(dx)>Math.abs(dy)?1:2;if(ax===1){y0=null;return}}
    if(dy<=0){if(d.classList.contains('drag')){d.style.transform='';}return}
    e.preventDefault();d.classList.add('drag');d.style.transform=`translateY(${dy}px)`;
  },{passive:false});
  d.addEventListener('touchend',()=>{
    if(y0==null)return;y0=null;
    const v=dy/Math.max(1,Date.now()-t0);
    if(d.classList.contains('drag')&&(dy>130||v>.6))sheetClose(d);
    else{d.classList.remove('drag');d.style.transform=''}
  });
}

$('#lists').addEventListener('click',e=>{const b=e.target.closest('[data-list]');if(!b||b.dataset.list===state.list)return;state.list=b.dataset.list;try{localStorage.setItem('plak-list',state.list)}catch{}buzz();render()});
/* ---------- Tara page: turntable + recent scans ---------- */
const scans=()=>{try{return JSON.parse(localStorage.getItem('plak-scans')||'[]')}catch{return[]}};
const saveScans=l=>{try{localStorage.setItem('plak-scans',JSON.stringify(l.slice(0,40)))}catch{}};
async function scanAdd(img,kind){
  const id='s'+Date.now().toString(36);const l=scans();
  try{await putCover('scan:'+id,await shrink(img,360))}catch{}
  l.unshift({id,t:Date.now(),kind,st:'aranıyor'});
  for(const o of l.slice(40))tx('covers','readwrite',x=>x.delete('scan:'+o.id)).catch(()=>{});
  saveScans(l);return id;
}
function scanSet(id,patch){if(!id)return;const l=scans();const o=l.find(x=>x.id===id);if(!o)return;Object.assign(o,patch);saveScans(l);if($('#tara').open)openTara(true)}
function scanDel(ids){const l=scans().filter(o=>!ids.includes(o.id));saveScans(l);for(const id of ids){tx('covers','readwrite',x=>x.delete('scan:'+id)).catch(()=>{});const u=scanUrls.get(id);if(u){URL.revokeObjectURL(u);scanUrls.delete(id)}}if(!l.length)taraEdit=false;openTara(true)}
const scanUrls=new Map();
async function scanImg(id){if(scanUrls.has(id))return scanUrls.get(id);try{const b=await getCover('scan:'+id);const u=b?URL.createObjectURL(b):'';scanUrls.set(id,u);return u}catch{return''}}
const ST={bulundu:'Bulundu',eklendi:'Koleksiyonda',istek:'İstiyorum listesinde','bulunamadı':'Bulunamadı',aday:'Seçim bekliyor','aranıyor':'Aranıyor'};
const BACK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
let taraAll=false,taraEdit=false;
let backfilling=false;
async function scanBackfill(){
  if(backfilling)return;backfilling=true;let changed=false;
  try{for(const o of scans().filter(o=>!o.official&&!o.nocov)){
    let b=null;
    const r=o.rid&&state.recs.find(x=>x.id===o.rid);const mb_=o.mbid||(r&&r.mbid)||'';
    if(mb_||o.rg){for(const u of [mb_&&CAA+encodeURIComponent(mb_)+'/front-250',o.rg&&CAA.replace('/release/','/release-group/')+encodeURIComponent(o.rg)+'/front-250'].filter(Boolean)){const x=await fetch(u).catch(()=>null);if(x&&x.ok){b=await x.blob();break}}}
    if(!b&&r&&r.hasCover)b=await getCover(r.id).catch(()=>null);
    if(b){await putCover('scan:'+o.id,await shrink(b,360).catch(()=>b));const u=scanUrls.get(o.id);if(u)URL.revokeObjectURL(u);scanUrls.delete(o.id);const l=scans(),e=l.find(x=>x.id===o.id);if(e)e.official=true;saveScans(l);changed=true}
    else if(r||mb_||o.rg){const l=scans(),e=l.find(x=>x.id===o.id);if(e)e.nocov=true;saveScans(l)}
  }}finally{backfilling=false}
  if(changed&&$('#tara').open)openTara(true);
}
async function openTara(keep){
  const d=$('#tara');setTimeout(scanBackfill,50);if(!keep){taraAll=false;taraEdit=false}const l=scans();
  const imgs=await Promise.all(l.map(o=>scanImg(o.id)));
  const name=o=>o.title?esc(o.title):(o.q?esc(o.q):'Bilinmeyen plak');
  const sub=o=>esc(o.artist||'');
  if(taraAll){
    d.innerHTML=`<div class="nav"><button class="ic" type="button" data-t="back" aria-label="Geri">${BACK}</button><span class="t">Son tarananlar</span>${l.length?`<button class="tx${taraEdit?' b':''}" type="button" data-t="edit">${taraEdit?'Bitti':'Düzenle'}</button>`:'<span style="width:44px"></span>'}</div>
    <div class="scroll tlist${taraEdit?' edit':''}">${l.length?l.map((o,i)=>`<div class="tlr${taraEdit?'':' tswr'}">${taraEdit?'':`<button type="button" class="tswd" data-t="del" data-id="${o.id}" tabindex="-1">Sil</button>`}${taraEdit?`<button type="button" class="tdel" data-t="del" data-id="${o.id}" aria-label="Taramayı sil"><i></i></button>`:''}<button type="button" class="tli" data-s="${o.id}"><span class="tth">${imgs[i]?`<img src="${imgs[i]}" alt="">`:''}</span><span class="ttx"><b>${name(o)}</b><span>${sub(o)}</span><small class="tst ${o.st}">${ST[o.st]||''}</small></span></button></div>`).join('')+(taraEdit?`<button type="button" class="tclr" data-t="clear">Tümünü temizle</button><p class="tnote">Sadece tarama geçmişi silinir, koleksiyonundaki plaklar kalır.</p>`:''):'<p class="tempty">Henüz tarama yok.</p>'}</div>`;
  }else{
    d.innerHTML=`<div class="scroll tpage">
    <form class="tsr" id="tsr"><label>${I.mag}<input type="search" id="tq" enterkeyhint="search" placeholder="Albüm ara" autocomplete="off" aria-label="Albüm ara"></label></form>
    <button type="button" class="vin tvin" data-t="scan" aria-label="Taramak için dokun"><div class="vdisc"><svg class="tring" viewBox="0 0 200 200"><defs><path id="tarc" d="M28,100 a72,72 0 0,1 144,0"/></defs><text text-anchor="middle"><textPath href="#tarc" startOffset="50%">TARAMAK İÇİN DOKUN</textPath></text></svg><div class="vlab"><i class="hole"></i></div></div><div class="sheen"></div></button>
    <div class="ths"><h3>Son tarananlar</h3>${l.length?'<button type="button" data-t="all">Tümü</button>':''}</div>
    ${l.length?`<div class="trow">${l.slice(0,12).map((o,i)=>`<button type="button" class="trc" data-s="${o.id}"><span class="tdisc"><span style="animation-delay:-${(i*1.7)%9}s">${imgs[i]?`<img src="${imgs[i]}" alt="">`:''}</span><i></i></span><b>${name(o)}</b><span>${sub(o)}</span></button>`).join('')}</div>`:'<p class="tempty">Taradığın plaklar burada görünecek.</p>'}
    </div>`;
  }
  tabOpen(d);
}
// swipe left on a row in "Son tarananlar": reveals Sil; a long swipe deletes
{let sw=null;const T=$('#tara'),W=80;
  const close=(x)=>T.querySelectorAll('.tlr.open').forEach(r=>{if(r!==x){r.classList.remove('open');r.querySelector('.tli').style.transform=''}});
  T.addEventListener('touchstart',e=>{const r=e.target.closest('.tlr.tswr');if(!r){close();return}close(r);const t=e.touches[0];sw={r,b:r.querySelector('.tli'),x:t.clientX,y:t.clientY,o:r.classList.contains('open')?-W:0,d:0,h:null}},{passive:true});
  T.addEventListener('touchmove',e=>{if(!sw)return;const t=e.touches[0],dx=t.clientX-sw.x,dy=t.clientY-sw.y;
    if(sw.h===null){if(Math.abs(dx)<6&&Math.abs(dy)<6)return;sw.h=Math.abs(dx)>Math.abs(dy);if(sw.h)sw.b.style.transition='none'}
    if(!sw.h)return;if(e.cancelable)e.preventDefault();sw.d=Math.min(0,sw.o+dx);sw.b.style.transform=`translateX(${sw.d}px)`;sw.r.classList.toggle('far',-sw.d>sw.r.clientWidth*.55)},{passive:false});
  T.addEventListener('touchend',()=>{if(!sw)return;const {r,b,d,h}=sw;sw=null;if(!h)return;b.style.transition='';T.dataset.swiped=Date.now();
    if(-d>r.clientWidth*.55){b.style.transform=`translateX(${-r.clientWidth}px)`;buzz();const id=r.querySelector('.tswd').dataset.id;setTimeout(()=>scanDel([id]),200);return}
    if(-d>W/2){r.classList.add('open');b.style.transform=`translateX(${-W}px)`}else{r.classList.remove('open');b.style.transform=''}});
}
$('#tara').addEventListener('click',async e=>{
  if(Date.now()-(+$('#tara').dataset.swiped||0)<350){e.stopPropagation();return}
  {const op=$('#tara .tlr.open');if(op&&!e.target.closest('.tswd')){op.classList.remove('open');op.querySelector('.tli').style.transform='';return}}
  const t=e.target.closest('[data-t]'),sc=e.target.closest('[data-s]');
  if(t){buzz();if(t.dataset.t==='scan'){t.classList.add('go');setTimeout(()=>{t.classList.remove('go');openForm();if(camSupported())openCam()},260);return}
    if(t.dataset.t==='all'){taraAll=true;return openTara(true)}if(t.dataset.t==='back'){taraAll=false;taraEdit=false;return openTara(true)}
    if(t.dataset.t==='edit'){taraEdit=!taraEdit;return openTara(true)}
    if(t.dataset.t==='del'){scanDel([t.dataset.id]);return}
    if(t.dataset.t==='clear'){if(!t.classList.contains('sure')){t.classList.add('sure');t.textContent='Emin misin? Tekrar bas';setTimeout(()=>{if(t.isConnected){t.classList.remove('sure');t.textContent='Tümünü temizle'}},3500);return}scanDel(scans().map(o=>o.id));taraEdit=false;toast('Tarama geçmişi temizlendi');return}}
  if(sc&&taraEdit)return;
  if(sc){buzz();const o=scans().find(x=>x.id===sc.dataset.s);if(!o)return;
    if(o.rid&&state.recs.find(r=>r.id===o.rid))return openDet(o.rid);
    openForm();const u=await scanImg(o.id);if(u&&o.kind!=='label'){try{const b=await (await fetch(u)).blob();await setCover(b)}catch{}}
    const q=[o.artist,o.title].filter(Boolean).join(' ')||o.q||'';if(q){$('#mq').value=q;search()}else $('#mqMsg').textContent='Bu taramada bir şey bulunamamıştı. Adını yazıp ara.';}
});
$('#tara').addEventListener('submit',e=>{e.preventDefault();const q=($('#tq').value||'').trim();if(!q)return;openForm();$('#mq').value=q;search()});
$('#frm').addEventListener('close',()=>{if($('#tara').open)openTara(true)});
/* ---------- in-app camera ---------- */
const CMI={
  cover:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="1.5"/><circle cx="12" cy="12" r="3.2"/></svg>',
  barcode:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6v12M7.5 6v12M10 6v12M13.5 6v12M16 6v12M20 6v12"/></svg>',
  label:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.6"/><circle cx="12" cy="12" r=".9" fill="currentColor"/></svg>'};
const cam={stream:null,timer:0,mode:'cover',busy:false,st:0,prev:null,steady:0,t0:0,auto:localStorage.getItem('plak-auto')!=='off'};
function camSupported(){return !!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)}
async function openCam(){
  let d=$('#camd');if(!d){d=document.createElement('dialog');d.id='camd';d.className='camd';document.body.appendChild(d)}
  d.innerHTML=`<video playsinline muted autoplay></video><div class="cshade"></div>
   <div class="cframe ${cam.mode}"><i></i><i></i><i></i><i></i></div>
   <div class="ctop"><button type="button" class="cbtn" data-c="close" aria-label="Kapat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button><span class="chint" id="chint"></span><button type="button" class="cauto" data-c="auto" aria-pressed="${cam.auto}">Otomatik</button></div>
   <div class="cbot"><div class="cmodes">${[['cover','Kapak'],['barcode','Barkod'],['label','Etiket']].map(([k,l])=>`<button type="button" data-m="${k}" aria-pressed="${cam.mode===k}">${CMI[k]}${l}</button>`).join('')}</div>
   <div class="crow"><button type="button" class="cbtn lib" data-c="lib" aria-label="Fotoğraflardan seç"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="m4 16 4.5-4.5 4 4L16 12l4 4"/><circle cx="15.5" cy="9" r="1.3"/></svg></button><button type="button" class="shut" data-c="shot" aria-label="Çek"><i></i></button><span style="width:52px"></span></div></div>`;
  d.classList.remove('flash');d.showModal();camHint();
  try{
    clearTimeout(cam.idle);
    const live=cam.stream&&cam.stream.getVideoTracks().some(t=>t.readyState==='live');
    if(live)cam.stream.getVideoTracks().forEach(t=>t.enabled=true);
    else cam.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}},audio:false});
    const v=d.querySelector('video');v.muted=true;v.setAttribute('playsinline','');v.srcObject=cam.stream;await v.play().catch(()=>{});
    camLive();camSteady();
  }catch(e){closeCam();toast('Kameraya erişilemedi. İzin verip tekrar dene, ya da fotoğraflardan seç.');pickPhoto(cam.mode)}
}
function camHint(){const h=$('#chint');if(h)h.textContent=cam.mode==='barcode'?'Barkodu çerçeveye getir':cam.mode==='label'?'Plağın ortasındaki etiketi çek':'Ön kapağı çerçeveye sığdır'}
function grabFrame(max){
  const v=$('#camd video'),f=$('#camd .cframe');if(!v||!v.videoWidth||!f)return grab(max);
  const R=v.getBoundingClientRect(),F=f.getBoundingClientRect(),vw=v.videoWidth,vh=v.videoHeight;
  const k=Math.max(R.width/vw,R.height/vh),ox=(R.width-vw*k)/2,oy=(R.height-vh*k)/2,pad=Math.min(F.width,F.height)*.03;
  let sx=(F.left-pad-R.left-ox)/k,sy=(F.top-pad-R.top-oy)/k,sw=(F.width+pad*2)/k,sh=(F.height+pad*2)/k;
  sx=Math.max(0,sx);sy=Math.max(0,sy);sw=Math.min(vw-sx,sw);sh=Math.min(vh-sy,sh);
  const sc=Math.min(1,max/Math.max(sw,sh)),c=document.createElement('canvas');c.width=Math.round(sw*sc);c.height=Math.round(sh*sc);
  c.getContext('2d').drawImage(v,sx,sy,sw,sh,0,0,c.width,c.height);return c;
}
function grab(max){const v=$('#camd video');if(!v||!v.videoWidth)return null;const s=Math.min(1,max/Math.max(v.videoWidth,v.videoHeight));const c=document.createElement('canvas');c.width=Math.round(v.videoWidth*s);c.height=Math.round(v.videoHeight*s);c.getContext('2d').drawImage(v,0,0,c.width,c.height);return c}
function camLive(){
  clearInterval(cam.timer);
  cam.timer=setInterval(async()=>{
    if(cam.busy||!cam.stream||cam.mode==='label')return;const c=grab(800);if(!c)return;cam.busy=true;
    try{await loadScript('vendor/zxing-reader.js');const Z=window.ZXingWASM;Z.prepareZXingModule({overrides:{locateFile:(p,pre)=>p.endsWith('.wasm')?new URL('vendor/'+p,location.href).href:pre+p},fireImmediately:true});
      const r=await Z.readBarcodes(c.getContext('2d').getImageData(0,0,c.width,c.height),{tryHarder:false,maxNumberOfSymbols:1,formats:['EAN13','EAN8','UPCA','UPCE']});
      const code=r.map(x=>String(x.text||'').replace(/\D/g,'')).find(t=>t.length>=8&&t.length<=14);
      if(code){$('#camd .cframe').classList.add('hit');buzz();const blob=await new Promise(res=>c.toBlob(res,'image/jpeg',.9));setTimeout(()=>{closeCam();photoFind(new File([blob],'barcode.jpg',{type:'image/jpeg'}))},250)}
    }catch{}finally{cam.busy=false}
  },600);
}
/* auto capture: when the picture inside the frame holds still and has detail, shoot by itself */
function camSteady(){
  clearInterval(cam.st);cam.prev=null;cam.steady=0;cam.armed=false;cam.t0=Date.now();
  const N=24,cv=document.createElement('canvas');cv.width=cv.height=N;const cx=cv.getContext('2d',{willReadFrequently:true});
  cam.st=setInterval(()=>{
    const v=$('#camd video'),f=$('#camd .cframe');if(!v||!v.videoWidth||!f||cam.busy)return;
    if(!cam.auto||cam.mode==='barcode'||Date.now()-cam.t0<1500){f.style.removeProperty('--p');f.classList.remove('lock');cam.steady=0;return}
    const m=Math.min(v.videoWidth,v.videoHeight)*.62;cx.drawImage(v,(v.videoWidth-m)/2,(v.videoHeight-m)/2*.9,m,m,0,0,N,N);
    const px=cx.getImageData(0,0,N,N).data,g=new Float32Array(N*N);let sum=0;
    for(let i=0;i<N*N;i++){g[i]=px[i*4]*.3+px[i*4+1]*.59+px[i*4+2]*.11;sum+=g[i]}
    const mean=sum/(N*N);let vr=0,df=0;for(let i=0;i<N*N;i++){vr+=(g[i]-mean)**2;if(cam.prev)df+=Math.abs(g[i]-cam.prev[i])}
    const sd=Math.sqrt(vr/(N*N));df=cam.prev?df/(N*N):99;cam.prev=g;
    if(df>9&&df<90)cam.armed=true; // only after the phone has moved onto something
    if(cam.armed&&df<4.5&&sd>20)cam.steady++;else cam.steady=Math.max(0,cam.steady-(df>10?99:2));
    const need=9,p=Math.min(1,cam.steady/need);
    f.classList.toggle('lock',p>0);f.style.setProperty('--p',p.toFixed(2));
    const h=$('#chint');if(h)h.textContent=p>0?'Sabit tut…':(cam.mode==='label'?'Plağın ortasındaki etiketi çek':'Ön kapağı çerçeveye sığdır');
    if(cam.steady>=need){clearInterval(cam.st);f.classList.add('hit');camShot()}
  },160);
}
// photo library (no capture attribute, so iPhone offers Photos instead of the camera)
function pickPhoto(mode){let i=$('#pickLib');if(!i){i=document.createElement('input');i.type='file';i.accept='image/*';i.id='pickLib';i.hidden=true;document.body.appendChild(i);
  i.addEventListener('change',async()=>{const f=i.files&&i.files[0];const m=i.dataset.m;i.value='';if(!f)return;
    if(m==='label'){draft._labelImg=await shrink(f,700).catch(()=>null);return photoFind(f,{noCover:true})}return photoFind(f)})}
  i.dataset.m=mode||'cover';i.click()}
async function camShot(){
  const d=$('#camd');const c=grabFrame(2000);if(!c)return;d.classList.add('flash');buzz();const blob=await new Promise(res=>c.toBlob(res,'image/jpeg',.9));const mode=cam.mode;closeCam();
  const f=new File([blob],'foto.jpg',{type:'image/jpeg'});
  if(mode==='label'){draft._labelImg=await shrink(f,700).catch(()=>null);toast('Etiket fotoğrafı eklendi');return photoFind(f,{noCover:true})}
  return photoFind(f);
}
// keep the camera stream between scans so iPhone doesn't ask again; release it after 3 idle minutes or when the app goes to the background
function camStop(){clearTimeout(cam.idle);if(cam.stream){cam.stream.getTracks().forEach(t=>t.stop());cam.stream=null}}
function closeCam(){clearInterval(cam.timer);clearInterval(cam.st);if(cam.stream){cam.stream.getVideoTracks().forEach(t=>t.enabled=false);clearTimeout(cam.idle);cam.idle=setTimeout(camStop,180000)}const d=$('#camd');if(d&&d.open){const v=d.querySelector('video');if(v)v.pause();d.close()}}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!($('#camd')&&$('#camd').open))camStop()});
document.addEventListener('click',async e=>{
  const d=$('#camd');
  const opener=e.target.closest('[data-cam]');
  if(opener&&camSupported()){e.preventDefault();e.stopPropagation();buzz();openCam();return}
  if(!d||!d.open||!d.contains(e.target))return;
  const m=e.target.closest('[data-m]');if(m){cam.mode=m.dataset.m;d.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b===m));d.querySelector('.cframe').className='cframe '+cam.mode;cam.steady=0;cam.armed=false;cam.t0=Date.now();camHint();buzz();return}
  const b=e.target.closest('[data-c]');if(!b)return;
  if(b.dataset.c==='close'){closeCam();return}
  if(b.dataset.c==='lib'){closeCam();pickPhoto(cam.mode);return}
  if(b.dataset.c==='shot'){clearInterval(cam.st);return camShot()}
  if(b.dataset.c==='auto'){cam.auto=!cam.auto;try{localStorage.setItem('plak-auto',cam.auto?'on':'off')}catch{}b.setAttribute('aria-pressed',cam.auto);cam.steady=0;camHint();buzz();toast(cam.auto?'Otomatik çekim açık':'Otomatik çekim kapalı')}
},true);
document.addEventListener('cancel',e=>{if(e.target.id==='camd'){closeCam()}},true);
/* ---------- home sections ---------- */
const SECS=[['spin','Bugün ne çalsam'],['recent','Son eklenenler'],['artists','Sanatçılar'],['genres','Türler'],['folders','Klasörler'],['want','İstiyorum']];
function secPrefs(){let p=[];try{p=JSON.parse(localStorage.getItem('plak-sections')||'[]')}catch{}const ids=SECS.map(x=>x[0]);p=p.filter(x=>ids.includes(x.id));ids.forEach(id=>{if(!p.find(x=>x.id===id))p.push({id,on:true})});return p}
function folders(){try{return JSON.parse(localStorage.getItem('plak-folders')||'[]')}catch{return[]}}
function saveFolders(f){try{localStorage.setItem('plak-folders',JSON.stringify(f))}catch{}}
let spinId='';
const H=(t,more)=>`<div class="sh"><h3>${t}</h3>${more||''}</div>`;
const ARW='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
function homeSections(){
  const all=cur(),own=all.filter(r=>!r.want),want=all.filter(r=>r.want),ro=!!state.friend;
  const out=[];
  for(const {id,on} of secPrefs()){if(!on)continue;
    if(id==='spin'&&own.length>1){let r=own.find(x=>x.id===spinId);if(!r){const day=Math.floor(Date.now()/864e5);r=own[hash(day+':'+own.length)%own.length];spinId=r.id}
      out.push(`<section class="hs">${H('Bugün ne çalsam')}<div class="spin"><button type="button" class="sp-c" data-id="${esc(r.id)}">${cover(r)}</button><div class="sp-t"><b>${esc(r.title)}</b><span>${esc(r.artist)}${r.year?' · '+esc(r.year):''}</span><button type="button" class="sp-n" data-h="spin"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5"/></svg>Başka bir tane</button></div></div></section>`)}
    if(id==='recent'&&own.length){const a=[...own].sort((x,y)=>(y.added||0)-(x.added||0)).slice(0,12);
      out.push(`<section class="hs">${H('Son eklenenler')}<div class="row">${a.map(r=>`<button type="button" class="rc" data-id="${esc(r.id)}">${cover(r)}<b>${esc(r.title)}</b><span>${esc(r.artist)}</span></button>`).join('')}</div></section>`)}
    if(id==='artists'&&own.length){const m=new Map();own.forEach(r=>{const k=(r.artist||'').trim();if(!k)return;const e=m.get(k)||{n:0,r};e.n++;m.set(k,e)});const a=[...m].sort((x,y)=>y[1].n-x[1].n||x[0].localeCompare(y[0],'tr')).slice(0,20);
      out.push(`<section class="hs">${H('Sanatçılar')}<div class="row">${a.map(([k,e])=>`<button type="button" class="ar" data-h="artist" data-v="${esc(k)}"><div class="ar-i">${cover(e.r)}</div><b>${esc(k)}</b><span>${e.n} plak</span></button>`).join('')}</div></section>`)}
    if(id==='genres'){const m=new Map();own.forEach(r=>String(r.genre||'').split(/[,/;]/).map(g=>g.trim()).filter(Boolean).forEach(g=>{const e=m.get(g)||{n:0,r};e.n++;m.set(g,e)}));
      if(m.size)out.push(`<section class="hs">${H('Türler')}<div class="row">${[...m].sort((x,y)=>y[1].n-x[1].n).map(([g,e])=>`<button type="button" class="gn" data-h="genre" data-v="${esc(g)}"><div class="gn-i">${cover(e.r)}</div><b>${esc(g)}</b><span>${e.n} plak</span></button>`).join('')}</div></section>`)}
    if(id==='folders'&&!ro){const f=folders();
      out.push(`<section class="hs">${H('Klasörler')}<div class="row">${f.map(x=>{const rs=x.ids.map(i=>state.recs.find(r=>r.id===i)).filter(Boolean);return `<button type="button" class="fd" data-h="folder" data-v="${esc(x.id)}"><div class="fd-i">${rs.slice(0,4).map(r=>cover(r)).join('')||''}</div><b>${esc(x.name)}</b><span>${rs.length} plak</span></button>`}).join('')}<button type="button" class="fd new" data-h="newfolder"><div class="fd-i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></div><b>Yeni klasör</b><span>Kendi listeni yap</span></button></div></section>`)}
    if(id==='want'){
      out.push(`<section class="hs">${H('İstiyorum',want.length?`<button type="button" class="more" data-h="wantall">Tümü ${ARW}</button>`:'')}${want.length?`<div class="row">${want.slice(0,12).map(r=>`<button type="button" class="rc" data-id="${esc(r.id)}">${cover(r)}<b>${esc(r.title)}</b><span>${esc(r.artist)}</span></button>`).join('')}</div>`:`<div class="wempty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg><b>Henüz istek yok</b><span>Plak eklerken "İstiyorum"a bas.</span></div>`}</section>`)}
  }
  return `<div class="secs">${out.join('')}<button type="button" class="secedit" data-h="edit">Bölümleri düzenle</button></div>`;
}
function setFilt(label,fn){state.filt={label,fn};state.list='raf';$('#view').scrollTo({top:0});render();buzz()}
$('#view').addEventListener('scroll',()=>{$('#foot').classList.toggle('dim',$('#view').scrollTop>60)},{passive:true});
$('#view').addEventListener('click',e=>{
  const b=e.target.closest('[data-h]');if(!b)return;e.stopPropagation();const h=b.dataset.h,v=b.dataset.v;
  if(h==='spin'){const own=cur().filter(r=>!r.want);if(own.length<2)return;let r;do{r=own[Math.floor(Math.random()*own.length)]}while(r.id===spinId);spinId=r.id;const sc=$('#view').scrollTop;render();$('#view').scrollTop=sc;buzz();return}
  if(h==='artist')return setFilt(v,r=>(r.artist||'').trim()===v);
  if(h==='genre')return setFilt('Tür: '+v,r=>String(r.genre||'').split(/[,/;]/).map(g=>g.trim()).includes(v));
  if(h==='folder'){const f=folders().find(x=>x.id===v);if(!f)return;state.filt={label:'Klasör: '+f.name,fn:r=>folders().find(x=>x.id===v)?.ids.includes(r.id),folder:v};state.list='raf';$('#view').scrollTo({top:0});render();return}
  if(h==='newfolder')return openFolder();
  if(h==='wantall'){state.list='want';try{localStorage.setItem('plak-list','want')}catch{}$('#view').scrollTo({top:0});render();return}
  if(h==='edit')return openSecEdit();
},true);
function openFolder(fid){
  const d=$('#me');const f=fid?folders().find(x=>x.id===fid):{id:'f'+Date.now().toString(36),name:'',ids:[]};const own=state.recs.filter(r=>!r.want).sort((a,b)=>(a.artist||'').localeCompare(b.artist||'','tr'));
  d.innerHTML=`<form id="fdf" style="display:contents"><div class="nav"><button class="tx" type="button" data-f="close">Vazgeç</button><span class="t">${fid?'Klasörü düzenle':'Yeni klasör'}</span><button class="tx b" type="submit">Kaydet</button></div>
  <div class="scroll"><div class="fg"><div class="fr"><label for="fdn">Adı</label><input id="fdn" name="n" value="${esc(f.name)}" placeholder="Örn. Pazar sabahı" required></div></div>
  <div class="pg"><h4>Plaklar</h4>${own.map(r=>`<label class="prow ck"><span>${esc(r.title)}<small>${esc(r.artist)}</small></span><input type="checkbox" name="i" value="${esc(r.id)}"${f.ids.includes(r.id)?' checked':''}><i class="cb"></i></label>`).join('')||'<p class="msg">Önce koleksiyonuna plak ekle.</p>'}</div>
  ${fid?'<button class="del" type="button" data-f="del"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2"/></svg><span>Klasörü sil</span></button>':''}</div></form>`;
  d.dataset.fid=f.id;d._f=f;if(!d.open)d.showModal();
}
$('#me').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b)return;const d=$('#me');if(b.dataset.f==='close')return sheetClose(d);if(b.dataset.f==='del'){saveFolders(folders().filter(x=>x.id!==d.dataset.fid));state.filt=null;sheetClose(d);render();toast('Klasör silindi')}});
$('#me').addEventListener('submit',e=>{if(e.target.id!=='fdf')return;e.preventDefault();const d=$('#me'),fd=new FormData(e.target);const name=String(fd.get('n')||'').trim();if(!name){toast('Klasöre bir ad ver');return}
  const f={...d._f,name,ids:fd.getAll('i').map(String)};const all=folders();const i=all.findIndex(x=>x.id===f.id);i<0?all.push(f):all[i]=f;saveFolders(all);sheetClose(d);if(state.filt&&state.filt.folder===f.id)state.filt.label='Klasör: '+name;render();toast('Klasör kaydedildi');buzz()});
function openSecEdit(){
  const d=$('#me');const p=secPrefs();const name=id=>SECS.find(x=>x[0]===id)[1];
  d.innerHTML=`<div class="nav"><span style="width:60px"></span><span class="t">Bölümleri düzenle</span><button class="tx b" type="button" data-s="done">Bitti</button></div><div class="scroll"><p class="msg" style="text-align:left;margin:4px 22px 10px">Göz simgesiyle gizle ya da göster, oklarla sırasını değiştir.</p><div class="pg">${p.map((x,i)=>`<div class="prow se${x.on?'':' off'}" data-id="${x.id}"><button type="button" class="eye" data-s="eye" aria-label="${x.on?'Gizle':'Göster'}">${x.on?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 3l18 18M10.6 6.1A9.7 9.7 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.6M6.6 6.6A17 17 0 0 0 2.5 12S6 18 12 18a9 9 0 0 0 4-.9"/></svg>'}</button><span>${name(x.id)}</span><button type="button" class="mv" data-s="up" aria-label="Yukarı"${i?'':' disabled'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg></button><button type="button" class="mv" data-s="down" aria-label="Aşağı"${i<p.length-1?'':' disabled'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button></div>`).join('')}</div></div>`;
  if(!d.open)d.showModal();
}
$('#me').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b)return;const d=$('#me');if(b.dataset.s==='done'){sheetClose(d);render();return}
  const id=b.closest('[data-id]').dataset.id;const p=secPrefs();const i=p.findIndex(x=>x.id===id);
  if(b.dataset.s==='eye')p[i].on=!p[i].on;
  if(b.dataset.s==='up'&&i>0)[p[i-1],p[i]]=[p[i],p[i-1]];
  if(b.dataset.s==='down'&&i<p.length-1)[p[i+1],p[i]]=[p[i],p[i+1]];
  try{localStorage.setItem('plak-sections',JSON.stringify(p))}catch{}buzz();openSecEdit()});
/* ---------- profile ---------- */
let avUrl='';
async function loadAvatar(){try{const b=await getCover('me-avatar');if(avUrl)URL.revokeObjectURL(avUrl);avUrl=b?URL.createObjectURL(b):''}catch{avUrl=''}meBtnPaint()}
function meBtnPaint(){const m=$('#meBtn');const b=m&&m.querySelector('.nav-av');if(!b)return;m.classList.toggle('has',!!avUrl);const has=!!avUrl;b.classList.toggle('has',has);if(has){b.dataset.svg=b.dataset.svg||b.innerHTML;b.innerHTML=`<img src="${avUrl}" alt="">`}else if(b.dataset.svg)b.innerHTML=b.dataset.svg}
const trMonth=d=>d.toLocaleDateString('tr-TR',{month:'long',year:'numeric'});
const ROW=(k,label,extra='',chev=true)=>`<button type="button" class="prow" data-p="${k}"><span>${label}</span>${extra}${chev?'<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>':''}</button>`;
const GH=t=>`<h4 class="pgh">${t}</h4>`;
const OUTR=(k,label,extra='')=>`<button type="button" class="prow" data-p="${k}"><span>${label}</span>${extra}<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 16 16 8M9.5 8H16v6.5"/></svg></button>`;
let meView='main';
/* paint the cover-coloured grainy flow into any box (profile "Son eklenen" card) */
function flowInto(box,r,img){
  if(!box)return;const draw=cols=>{const cv=document.createElement('canvas'),k=Math.min(3,devicePixelRatio||1);cv.width=Math.max(1,Math.round(box.clientWidth*k));cv.height=Math.max(1,Math.round(box.clientHeight*k));box.innerHTML='';box.appendChild(cv);
    const lit=c=>{const m=String(c).match(/\d+/g);if(!m)return c;const f=isDark()?.12:0;const [R,G,B]=m.slice(0,3).map(Number);return `rgb(${R+(255-R)*f|0},${G+(255-G)*f|0},${B+(255-B)*f|0})`};
    try{flowPaint(cv,cols.map(lit),hash(String(r.id))||7)}catch{}};
  const fall=()=>{const h=hash((r.artist||'')+(r.title||''))%360;draw([`hsl(${h} 60% 52%)`,`hsl(${(h+40)%360} 55% 48%)`].map(hslRgb))};
  if(!img){fall();return}
  coverPal(img).then(c=>c?draw(c):fall())
}
function hslRgb(c){const m=String(c).match(/[\d.]+/g);if(!m)return c;const [H,S0,L0]=m.map(Number),S=S0/100,L=L0/100,f=n=>{const k=(n+H/30)%12,a=S*Math.min(L,1-L);return Math.round(255*(L-a*Math.max(-1,Math.min(k-3,9-k,1))))};return `rgb(${f(0)},${f(8)},${f(4)})`}
async function openMe(view){
  meView=view||'main';
  const d=$('#me');const own=state.recs.filter(r=>!r.want),want=state.recs.filter(r=>r.want);
  const now=new Date(),m0=new Date(now.getFullYear(),now.getMonth(),1).getTime();
  const month=own.filter(r=>(r.added||0)>=m0).length,artists=new Set(own.map(r=>(r.artist||'').toLocaleLowerCase('tr')).filter(Boolean)).size;
  let name='',user='',since='';
  try{name=localStorage.getItem('plak-name')||''}catch{}
  if(cloud.profile)user=cloud.profile.username;
  if(cloud.user&&cloud.user.created_at)since=trMonth(new Date(cloud.user.created_at));
  else{const first=state.recs.reduce((a,r)=>Math.min(a,r.added||Infinity),Infinity);if(isFinite(first))since=trMonth(new Date(first))}
  const title=name||(user?'@'+user:'Plak sever');
  const sub=cloud.user?(user&&name?'@'+user:''):'';
  const stat=(n,l)=>`<div class="st"><b>${n}</b><span>${l}</span></div>`;
  const big=(n,l,sm)=>`<div class="mbi"><b>${n}</b><span>${l}</span>${sm?`<small>${sm}</small>`:''}</div>`;
  const top=(f)=>{const m=new Map();own.forEach(r=>f(r).forEach(k=>{k=String(k||'').trim();if(!k)return;const key=k.toLocaleLowerCase('tr');const e=m.get(key)||[k,0];e[1]++;m.set(key,e)}));return [...m.values()].sort((a,b)=>b[1]-a[1])[0]||null};
  const topA=top(r=>[r.artist]),topG=top(r=>String(r.genre||'').split(/\s*[,/]\s*/));
  const old=own.filter(r=>/^\d{4}/.test(String(r.year||''))).sort((a,b)=>parseInt(a.year)-parseInt(b.year))[0]||null;
  const byAdd=[...own].sort((a,b)=>(b.added||0)-(a.added||0)),last=byAdd[0]||null;
  const strip=byAdd.map(r=>urls.get(r.id)||(r.coverUrl&&/^https:\/\//.test(r.coverUrl)?r.coverUrl:'')).filter(Boolean).slice(0,14);
  const gear='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  const back='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>';
  let body;
  if(meView==='set'){
    body=`<div class="nav"><button class="ic" type="button" data-p="main" aria-label="Geri">${back}</button><span class="t">Ayarlar</span><span style="width:44px"></span></div>
  <div class="scroll mset">
    ${GH('Hesap')}<div class="pg">${cloud.user?ROW('friends','Giriş',`<em>${esc((cloud.user.app_metadata&&cloud.user.app_metadata.provider)==='google'?'Google':'E-posta')}</em>`,false)+(cloud.profile?ROW('friends','Kullanıcı adı',`<em>@${esc(cloud.profile.username)}</em>`,false):''):ROW('signin','Giriş yap ya da hesap aç')}</div>
    ${GH('Tercihler')}<div class="pg"><button type="button" class="prow" data-p="motion" role="switch" aria-checked="${motion.on}"><span>Eğince çevir</span><i class="sw"></i></button>${ROW('theme','Görünüm',`<em>${isDark()?'Gece':'Gündüz'}</em>`,false)}</div>
    ${GH('Verilerin')}<div class="pg">${ROW('backup','Yedek al')}${ROW('restore','Yedekten geri yükle')}${ROW('imp','CSV içe aktar')}</div>
    ${GH('Paylaş')}<div class="pg">${OUTR('share','Arkadaşınla paylaş')}</div>
    ${GH('Yasal')}<div class="pg">${ROW('legal','Gizlilik ve kaynaklar')}</div>
    ${cloud.user?`<div class="pg" style="margin-top:28px">${ROW('logout','Çıkış yap','',false)}${ROW('wipe','Hesabımı ve verilerimi sil','',false)}</div>`:''}
    <p class="ver">BuPlak</p></div>`;
  }else if(meView==='legal'){
    body=`<div class="nav"><button class="ic" type="button" data-p="set" aria-label="Geri">${back}</button><span class="t">Gizlilik ve kaynaklar</span><span style="width:44px"></span></div>
  <div class="scroll mset">
    <div class="pg" style="margin-top:14px">${OUTR('privacy','Gizlilik ve KVKK')}</div>
    ${GH('Veri kaynakları')}<div class="pg">${OUTR('src-arch','Album data provided by Discogs')}${OUTR('src-mb','MusicBrainz ve Cover Art Archive')}${OUTR('src-wiki','Wikipedia (CC BY-SA)')}</div>
    <p class="legal" style="text-align:left;margin:12px 36px 0">This application uses Discogs' API but is not affiliated with, sponsored or endorsed by Discogs. 'Discogs' is a trademark of Zink Media, LLC.</p></div>`;
  }else{
    body=`<div class="nav"><span style="width:44px"></span><span class="t">Profil</span><button class="ic" type="button" data-p="set" aria-label="Ayarlar">${gear}</button></div>
  <div class="scroll">${strip.length>=3?`<div class="mstrip" aria-hidden="true"><div class="mst-in">${(()=>{let l=[...strip];while(l.length<10)l=l.concat(strip);return [...l,...l]})().map(u=>`<img src="${esc(u)}" alt="">`).join('')}</div></div>`:''}<div class="me-hero">
    <button type="button" class="me-av" data-p="avatar" aria-label="Profil fotoğrafı">${avUrl?`<img src="${avUrl}" alt="">`:`<span>${esc((name||user||'B').slice(0,1).toLocaleUpperCase('tr'))}</span>`}<i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.7l1.4-2h4.8l1.4 2h1.7A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.5" r="3.2"/></svg></i></button>
    <div class="me-id"><h2>${esc(title)}</h2>${sub?`<p>${esc(sub)}</p>`:''}${since?`<p class="since">${esc(since)} tarihinden beri</p>`:''}</div>
  </div>
  <div class="mbig">${big(own.length,'plak',month?`bu ay +${month}`:(want.length?`${want.length} istek listende`:''))}${big(artists,'sanatçı',topA?`en çok ${esc(topA[0])} (${topA[1]})`:'')}${topG?big(esc(topG[0]),'favori tür',`${topG[1]} plak`):''}${old?big(esc(old.year),'en eski plağın',esc(old.title)):''}</div>
  ${last?`<button type="button" class="mlast" data-p="last" data-id="${esc(last.id)}"><span class="mlf"></span>${cover(last)}<span class="mlt"><small>Son eklenen</small><b>${esc(last.title)}</b><em>${esc(last.artist)}${last.added?' · '+ago(last.added):''}</em></span></button>`:''}
  <div class="pg">${cloud.user?ROW('friends','Arkadaşlar',`<em>${(cloud.reqs||[]).length?cloud.reqs.length+' istek':cloud.friends.length||''}</em>`):ROW('signin','Giriş yap ya da hesap aç','')}</div>
  </div>`;
  }
  d.innerHTML=body;
  if(!d.open)tabOpen(d);
  {const c=d.querySelector('.mlast');if(c&&last)requestAnimationFrame(()=>flowInto(c.querySelector('.mlf'),last,c.querySelector('img')))}
}
$('#me').addEventListener('click',async e=>{
  const b=e.target.closest('[data-p]');if(!b)return;const d=$('#me'),p=b.dataset.p;buzz();
  if(p==='close')return sheetClose(d);
  if(p==='set'||p==='main'||p==='legal'){openMe(p);d.querySelector('.scroll')&&(d.querySelector('.scroll').scrollTop=0);return}
  if(p==='share'){const u='https://beguney.github.io/bu-plak/';try{if(navigator.share)await navigator.share({title:'BuPlak',text:'Plak koleksiyonumu BuPlak\'ta tutuyorum.',url:u});else{await navigator.clipboard.writeText(u);toast('Bağlantı kopyalandı')}}catch{}return}
  if(p==='src-arch')return window.open('https://www.discogs.com','_blank','noopener');
  if(p==='src-mb')return window.open('https://musicbrainz.org','_blank','noopener');
  if(p==='src-wiki')return window.open('https://www.wikipedia.org','_blank','noopener');
  if(p==='avatar')return $('#avf').click();
  if(p==='last'){openDet(b.dataset.id);return}
  if(p==='motion'){if(motion.on){mSet('off');stopMotion()}else await askMotion();return mMenu()}
  if(p==='theme'){setTheme(!isDark());return openMe(meView)}
  if(p==='friends'){sheetClose(d);return act('acct')}
  if(p==='signin'){sheetClose(d);return openAccount()}
  if(p==='backup')return backup();
  if(p==='restore')return $('#bak').click();
  if(p==='imp')return $('#csv').click();
  if(p==='privacy')return window.open('gizlilik.html','_blank','noopener');
  if(p==='wipe'){const b=d.querySelector('[data-p=wipe] span');if(!d._wipeOk){d._wipeOk=true;b.textContent='Emin misin? Tekrar bas';setTimeout(()=>{d._wipeOk=false;if(b.isConnected)b.textContent='Hesabımı ve verilerimi sil'},4000);return}d._wipeOk=false;await wipeAccount();sheetClose(d);return}
  if(p==='logout'){await cloud.sb.auth.signOut();try{localStorage.removeItem('plak-name')}catch{}sheetClose(d);toast('Çıkış yapıldı')}
});
$('#avf').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const b=await shrink(f,600);await putCover('me-avatar',b);await loadAvatar();if($('#me').open)openMe();toast('Profil fotoğrafı güncellendi')}catch(err){toast(err.message||'Olmadı')}});
/* ---------- tilt the phone, the sleeves turn ---------- */
const motion={on:false,got:false,base:null,ty:0,tx:0,y:0,x:0,ly:0,lx:0,raf:0};
const mPref=()=>{try{return localStorage.getItem('plak-motion')||''}catch{return''}};
const mSet=v=>{try{localStorage.setItem('plak-motion',v)}catch{}};
const needPerm=()=>typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function';
function onOrient(e){
  if(e.gamma==null)return;motion.got=true;
  const land=Math.abs((screen.orientation&&screen.orientation.angle)||window.orientation||0)===90;
  const g=land?e.beta:e.gamma, b=land?e.gamma:e.beta;
  if(motion.base===null)motion.base={g,b};
  motion.base.g+=(g-motion.base.g)*.004;motion.base.b+=(b-motion.base.b)*.004; // slow re-centre
  const cl=(v,m)=>Math.max(-m,Math.min(m,v));
  motion.ty=cl((g-motion.base.g)*1.7,62);motion.tx=cl(-(b-motion.base.b)*.5,10);
}
function mLoop(){
  motion.y+=(motion.ty-motion.y)*.12;motion.x+=(motion.tx-motion.x)*.12;
  const c=$('#crate');
  if(c&&!document.hidden&&!document.querySelector('dialog[open]')&&(Math.abs(motion.y-motion.ly)>.08||Math.abs(motion.x-motion.lx)>.08)){motion.ly=motion.y;motion.lx=motion.x;c.style.setProperty('--gy',motion.y.toFixed(1)+'deg');c.style.setProperty('--gx',motion.x.toFixed(1)+'deg')}
  motion.raf=motion.on?requestAnimationFrame(mLoop):0;
}
function startMotion(){if(motion.on)return;motion.on=true;motion.base=null;addEventListener('deviceorientation',onOrient);if(!motion.raf)motion.raf=requestAnimationFrame(mLoop);mChip();mMenu()}
function stopMotion(){motion.on=false;removeEventListener('deviceorientation',onOrient);motion.ty=motion.tx=0;motion.y=motion.x=0;const c=$('#crate');if(c){c.style.removeProperty('--gy');c.style.removeProperty('--gx')}mChip();mMenu()}
async function askMotion(){
  if(needPerm()){try{const r=await DeviceOrientationEvent.requestPermission();if(r!=='granted'){mSet('off');stopMotion();toast('Hareket izni verilmedi. Ayarlardan açabilirsin.');return false}}catch{toast('Hareket izni alınamadı. Uygulamayı kapatıp açınca tekrar dene.');return false}}
  mSet('on');startMotion();return true;
}
function toggleMotion(){if(motion.on){mSet('off');stopMotion();toast('Eğince çevirme kapandı')}else askMotion().then(ok=>ok&&toast('Telefonu sağa sola eğ, plak dönsün'))}
function mMenu(){const s=document.querySelector('#me [data-p=motion]');if(s)s.setAttribute('aria-checked',String(motion.on))}
function mChip(){
  let c=$('#mchip');const show=!motion.on&&!mPref()&&state.recs.length>0&&'DeviceOrientationEvent' in window&&matchMedia('(pointer:coarse)').matches;
  if(!show){if(c)c.remove();return}
  if(c)return;c=document.createElement('div');c.id='mchip';c.className='mchip';
  c.innerHTML='<span>Telefonu eğince plaklar dönsün mü?</span><button type="button" data-m="on">Aç</button><button type="button" data-m="off" aria-label="Kapat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 7l10 10M17 7 7 17"/></svg></button>';
  c.addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b)return;if(b.dataset.m==='on')askMotion();else{mSet('off');mChip()}});
  document.body.appendChild(c);
}
function initMotion(){
  mMenu();
  if(mPref()!=='off'){ // on by default (Burak's wish); only an explicit "off" keeps it off
    startMotion();
    // iOS may need the permission call again from a tap; do it silently on the first touch if no events arrive
    // iOS only grants motion from a real tap: ask right inside the first touchend (no timers), retry on later taps until answered
    if(needPerm()){const ask=e=>{if(motion.got||!motion.on){removeEventListener('touchend',ask,true);return}if(!e.target.closest||!e.target.closest('#crate'))return;
      DeviceOrientationEvent.requestPermission().then(r=>{removeEventListener('touchend',ask,true);if(r==='granted'){mSet('on');toast('Telefonu sağa sola eğ, plaklar dönsün')}else{mSet('off');stopMotion()}}).catch(()=>{})};
      addEventListener('touchend',ask,true)}
  }else setTimeout(mChip,2500);
}
$('#det').addEventListener('close',pvStop);
// swiped to other records inside the detail: the shelf follows, so closing lands on the record you were looking at
$('#det').addEventListener('close',()=>{if(detLast&&detLast!==detFrom&&!state.friend)shelfTo(detLast,false)});
// no pinch / double-tap zoom anywhere in the app
['gesturestart','gesturechange'].forEach(t=>document.addEventListener(t,e=>e.preventDefault(),{passive:false}));
document.addEventListener('touchmove',e=>{if(e.touches&&e.touches.length>1)e.preventDefault()},{passive:false});
/* ---------- greeting ---------- */
let greeted=false;
async function greetName(){
  let n='';
  try{n=localStorage.getItem('plak-name')||''}catch{}
  if(cloud.sb){try{
    const {data}=await cloud.sb.auth.getSession();const u=data&&data.session&&!data.session.user.is_anonymous&&data.session.user;
    if(!u)return n;
    const m=u.user_metadata||{};let full=(m.full_name||m.name||'').trim();
    if(!full){const {data:p}=await cloud.sb.from('profiles').select('username,display_name').eq('id',u.id).maybeSingle();full=p?(p.display_name||p.username||''):''}
    if(full){n=full.split(/\s+/)[0];n=n.charAt(0).toLocaleUpperCase('tr')+n.slice(1);try{localStorage.setItem('plak-name',n)}catch{}}
  }catch{}}
  return n;
}
async function greet(){
  if(greeted)return;greeted=true;
  const h=document.createElement('div');h.className='hello';h.setAttribute('role','status');
  h.innerHTML='<div class="cloud"><i></i><i></i><i></i></div><svg class="ctail" viewBox="0 0 400 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="hrg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0A84FF"/><stop offset=".4" stop-color="#2f3fd6"/><stop offset=".62" stop-color="#8a3fc8"/><stop offset=".8" stop-color="#ff6a3d"/><stop offset="1" stop-color="#ffb04a"/></linearGradient><filter id="hgr" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur in="SourceGraphic" stdDeviation="20" result="b"/><feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="1" seed="3" result="n"/><feDisplacementMap in="b" in2="n" scale="54" xChannelSelector="R" yChannelSelector="G"/></filter></defs><g filter="url(#hgr)"><path d="M200 330 C 320 360, 330 450, 300 520 S 360 640, 470 620" fill="none" stroke="url(#hrg)" stroke-width="60" stroke-linecap="round"/></g></svg><div class="spl-spot"></div><div class="spl-top"><svg class="lmark spl-mark dk" viewBox="88 148 336 216" aria-hidden="true"><rect class="b1" x="88" y="148" width="25.5" height="216"/><rect class="b2" x="125" y="148" width="26" height="216"/><rect class="b3" x="162" y="148" width="26" height="216"/><rect class="sq" x="208" y="148" width="215.5" height="216"/><circle class="ho" cx="315" cy="256" r="62"/><circle class="dt" cx="315" cy="256" r="25.7"/></svg><span>BuPlak</span></div><div class="spl-hi"><span class="spl-l"><span class="spl-a">Hoşgeldin</span></span><span class="spl-l"><b class="spl-b l2"></b></span><i class="spl-line"></i></div><div class="vin spl-vin"><div class="vdisc"><div class="vlab"><i class="hole"></i></div></div><div class="sheen"></div></div><div class="spl-vig"></div><div class="spl-grain"></div>';
  document.body.appendChild(h);
  unboot();
  let cn='';try{cn=localStorage.getItem('plak-name')||''}catch{}
  const gp=greetName();const n=cn||await Promise.race([gp,new Promise(r=>setTimeout(()=>r(''),1500))]);
  const l2=h.querySelector('.l2');if(n){l2.textContent=n;h.querySelector('.spl-a').textContent='Hoşgeldin,'}else l2.parentNode.remove();
  try{await Promise.race([Promise.all([document.fonts.load('600 30px Geist'),document.fonts.load('400 30px Geist')]),new Promise(r=>setTimeout(r,700))])}catch{}
  await fitMarks(h);
  {const sv=h.querySelector('.lmark'),W=sv?sv.getBoundingClientRect().width:78;
   h.querySelectorAll('.spl-a,.spl-b').forEach(e=>{const cs=getComputedStyle(e);const b=bearing(e.textContent.trim()[0]||'H',`${cs.fontWeight} ${cs.fontSize} Geist`);e.style.marginLeft=(-b*parseFloat(cs.fontSize)).toFixed(2)+'px'});
   const ln=h.querySelector('.spl-line');if(ln)ln.style.width=W+'px'}
  requestAnimationFrame(()=>h.classList.add('go'));
  let done=false;const end=()=>{if(done)return;done=true;h.classList.add('out');setTimeout(()=>h.remove(),650)};
  h.addEventListener('click',end);setTimeout(end,3200);
}
const APPV=137;
function vnew(){return fetch('version.txt?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.text():'').then(t=>{const n=parseInt(t,10);if(n>APPV&&!sessionStorage.getItem('plak-rl-'+n)){sessionStorage.setItem('plak-rl-'+n,'1');location.replace(location.pathname+'?r='+n);return true}return false}).catch(()=>false)}
/* ---------- boot ---------- */
// nothing is drawn until the records are loaded, so an empty shelf never flashes before the opening
const unboot=()=>{const b=document.getElementById('boot');if(b){b.style.opacity='0';setTimeout(()=>b.remove(),300)}};setTimeout(unboot,5000);
(async()=>{
  try{idb=await openDB();await load();initCloud()}
  catch{render();unboot();$('#status').textContent='Bu tarayıcı kayıt yapmaya izin vermiyor; gizli sekmede olabilirsin.';return}
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  if(!standalone&&!NATIVE&&!state.recs.length&&/iPhone|iPad|Android/i.test(navigator.userAgent))$('#status').textContent='İpucu: Paylaş menüsünden "Ana Ekrana Ekle" ile uygulama gibi açabilirsin.';
  let welcomed=false;try{welcomed=!!localStorage.getItem('plak-welcomed')}catch{}
  if(!welcomed){let signed=false;if(cloud.sb){try{const {data}=await cloud.sb.auth.getSession();signed=!!(data&&data.session&&!data.session.user.is_anonymous)}catch{}}if(!signed&&!state.recs.length)showWelcome();else{try{localStorage.setItem('plak-welcomed','1')}catch{}}}
  // a newer version is out: reload now, before the opening plays, instead of halfway through it
  if(await Promise.race([vnew(),new Promise(r=>setTimeout(()=>r(false),800))]))return;
  if($('#welcome').classList.contains('gone'))greet();else unboot();
  initMotion();loadAvatar();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
  // the iPhone app's web view keeps index.html cached for a while: check the published version and reload past the cache
  const vchk=vnew;
  vchk();document.addEventListener('visibilitychange',()=>{if(!document.hidden)vchk()});
})();
// iOS leaves the page scrolled up after the keyboard closes, which lifts the bottom bar: snap back
{const fix=()=>{if(document.activeElement&&/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))return;if(window.scrollY||document.documentElement.scrollTop||document.body.scrollTop){window.scrollTo(0,0);document.documentElement.scrollTop=0;document.body.scrollTop=0}};
  document.addEventListener('focusout',()=>setTimeout(fix,60));document.addEventListener('focusout',()=>setTimeout(fix,350));
  if(window.visualViewport)visualViewport.addEventListener('resize',()=>setTimeout(fix,60));
  addEventListener('scroll',()=>{if(!document.activeElement||!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))fix()},{passive:true});}
}
