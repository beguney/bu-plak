'use strict';
{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state={recs:[],view:localStorage.getItem('plak-view')||'crate',q:'',genre:'',sort:'added'};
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
}

/* ---------- rendering ---------- */
function cover(r,src){
  const u=src||urls.get(r.id)||(r.coverUrl&&/^https:\/\//.test(r.coverUrl)?r.coverUrl:'');
  if(u)return `<div class="cov"><img src="${esc(u)}" alt="" loading="lazy" decoding="async"></div>`;
  const h=hash((r.artist||'')+(r.title||''))%360;
  return `<div class="cov"><div class="gen" style="background:linear-gradient(150deg,hsl(${h} 55% 42%),hsl(${(h+40)%360} 50% 18%))"><i></i><span>${esc(r.artist)}</span><b>${esc(r.title)}</b></div></div>`;
}
function filtered(){
  const q=state.q.toLocaleLowerCase('tr');
  const a=state.recs.filter(r=>(!state.genre||r.genre===state.genre)&&(!q||[r.artist,r.title,r.label,r.catno,r.year,r.notes].join(' ').toLocaleLowerCase('tr').includes(q)));
  const k=state.sort;
  return a.sort((x,y)=>k==='added'?(y.added||0)-(x.added||0):k==='year'?(Number(x.year)||9999)-(Number(y.year)||9999):String(x[k]||'').localeCompare(String(y[k]||''),'tr'));
}
function stats(){
  const r=state.recs,ar=new Set(r.map(x=>x.artist)).size,sum=r.reduce((s,x)=>s+(Number(x.price)||0),0);
  $('#stats').innerHTML=`<span><b>${r.length}</b> plak</span><span><b>${ar}</b> sanatçı</span>`+(sum?`<span><b>${esc(money(sum))}</b> harcandı</span>`:'');
  const gs=[...new Set(r.map(x=>x.genre).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr'));
  $('#genre').innerHTML='<option value="">Tüm türler</option>'+gs.map(g=>`<option${g===state.genre?' selected':''}>${esc(g)}</option>`).join('');
}
function render(){
  stats();
  document.querySelectorAll('.seg button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===state.view));
  const v=$('#view'),a=filtered();
  if(!state.recs.length){
    v.innerHTML=`<div class="empty"><svg viewBox="0 0 140 140" aria-hidden="true"><circle cx="92" cy="68" r="46" fill="#111"/><circle cx="92" cy="68" r="34" fill="none" stroke="#2a2a2a"/><circle cx="92" cy="68" r="15" fill="#d8321f"/><circle cx="92" cy="68" r="2.5" fill="#111"/><rect x="8" y="20" width="62" height="96" rx="3" fill="#d8321f"/></svg><h2>Rafın şimdilik boş</h2><p>İlk plağını ekle. Plak aramayla sanatçıyı ya da albümü yaz, kapak, yıl, plak şirketi ve parça listesi kendiliğinden gelsin.</p><div class="row"><button class="btn pri" type="button" data-act="add">+ İlk plağı ekle</button><button class="btn" type="button" data-act="restore">Yedekten geri yükle</button></div></div>`;
    return;
  }
  if(!a.length){v.innerHTML='<div class="empty"><h2>Bulunamadı</h2><p>Aramanı ya da tür filtresini değiştir.</p></div>';return}
  if(state.view==='crate'){
    v.innerHTML=`<div class="crate" id="crate" tabindex="0" aria-label="Plak kasası">${a.map(r=>`<button class="sl" type="button" data-id="${esc(r.id)}">${cover(r)}<div class="cap"><b>${esc(r.title)}</b><span>${esc(r.artist)}${r.year?' · '+esc(r.year):''}</span></div></button>`).join('')}</div><div class="ctl"><button class="btn" type="button" id="prev" aria-label="Önceki">←</button><button class="btn" type="button" id="next" aria-label="Sonraki">→</button></div>`;
    $('#crate').addEventListener('scroll',()=>requestAnimationFrame(tilt),{passive:true});tilt();
  }else if(state.view==='shelf'){
    v.innerHTML=`<div class="shelf">${a.map(r=>`<button class="spn" type="button" data-id="${esc(r.id)}" style="background:${esc(tone(r))};height:${270+hash(r.id)%40}px" title="${esc(r.artist+' – '+r.title)}"><span>${esc(r.artist)} · ${esc(r.title)}</span><small>${esc(r.year||'')}</small></button>`).join('')}</div>`;
  }else{
    v.innerHTML=`<div class="grid">${a.map(r=>`<button class="gi" type="button" data-id="${esc(r.id)}">${cover(r)}<b>${esc(r.title)}</b><span>${esc(r.artist)}${r.year?' · '+esc(r.year):''}</span></button>`).join('')}</div>`;
  }
}
let lastOn=null;
function tilt(){
  const c=$('#crate');if(!c)return;
  const mid=c.scrollLeft+c.clientWidth/2;let best=null,bd=1e9;
  for(const s of c.children){
    const d=(s.offsetLeft+s.offsetWidth/2-mid)/s.offsetWidth,ad=Math.abs(d);
    const rot=Math.max(-62,Math.min(62,-d*70));
    s.style.transform=ad<.35?'translateZ(60px)':`rotateY(${rot}deg) translateZ(${-ad*30}px)`;
    s.style.zIndex=1000-Math.round(ad*10);
    if(ad<bd){bd=ad;best=s}
  }
  for(const s of c.children)s.classList.toggle('on',s===best);
  if(best&&best!==lastOn){if(lastOn)buzz();lastOn=best}
}
function step(n){const c=$('#crate');if(!c)return;const on=c.querySelector('.on');const t=on&&(n>0?on.nextElementSibling:on.previousElementSibling);t&&t.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'})}

/* ---------- detail ---------- */
function openDet(id){
  const r=state.recs.find(x=>x.id===id);if(!r)return;
  const rows=[['Plak şirketi',r.label],['Katalog no',r.catno],['Format',r.format],['Ülke',r.country],['Yıl',r.year],['Tür',r.genre],['Barkod',r.barcode]].filter(x=>x[1]);
  const mine=[['Kondisyon (plak)',r.cond],['Kondisyon (kapak)',r.sleeve],['Alış fiyatı',money(r.price)],['Nereden',r.from],['Eklenme',r.added?new Date(r.added).toLocaleDateString('tr-TR'):'']].filter(x=>x[1]);
  const tr=(r.tracks||'').split('\n').map(s=>s.trim()).filter(Boolean);
  const d=$('#det');
  d.innerHTML=`<button class="x" type="button" data-act="close" aria-label="Kapat">×</button><div class="sh"><div class="art" style="--lab:${esc(tone(r))}">${cover(r)}<div class="disc"></div></div><div class="meta"><h2>${esc(r.title)}</h2><div class="ar">${esc(r.artist)}</div><div class="tags">${[r.year,r.genre,r.format].filter(Boolean).map(t=>`<span>${esc(t)}</span>`).join('')}</div>
  <div class="tabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-tab="a">Baskı</button><button type="button" role="tab" aria-selected="false" data-tab="b">Parçalar</button><button type="button" role="tab" aria-selected="false" data-tab="c">Benim kopyam</button></div>
  <div data-pane="a">${rows.length?`<dl>${rows.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`:'<p class="notes">Baskı bilgisi yok. Düzenle diyerek ekleyebilirsin.</p>'}</div>
  <div data-pane="b" hidden>${tr.length?`<ol>${tr.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>`:'<p class="notes">Parça listesi eklenmemiş.</p>'}</div>
  <div data-pane="c" hidden>${mine.length?`<dl>${mine.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`:''}${r.notes?`<p class="notes">${esc(r.notes)}</p>`:(mine.length?'':'<p class="notes">Not yok.</p>')}</div>
  </div></div><div class="acts"><button class="btn" type="button" data-act="del" data-id="${esc(r.id)}">Sil</button><button class="btn pri" type="button" data-act="edit" data-id="${esc(r.id)}">Düzenle</button></div>`;
  d.showModal();buzz();
}
$('#det').addEventListener('click',async e=>{
  const d=$('#det');if(e.target===d)return d.close();
  const t=e.target.closest('[data-tab]');
  if(t){d.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b===t));d.querySelectorAll('[data-pane]').forEach(p=>p.hidden=p.dataset.pane!==t.dataset.tab);return}
  const b=e.target.closest('[data-act]');if(!b)return;
  if(b.dataset.act==='close')d.close();
  if(b.dataset.act==='edit'){d.close();openForm(b.dataset.id)}
  if(b.dataset.act==='del'){
    if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Emin misin? Tekrar bas';b.classList.add('red');return}
    const id=b.dataset.id;await delRec(id);await delCover(id).catch(()=>{});
    if(urls.has(id)){URL.revokeObjectURL(urls.get(id));urls.delete(id)}
    state.recs=state.recs.filter(x=>x.id!==id);d.close();render();toast('Silindi');
  }
});

/* ---------- add / edit form ---------- */
let draft=null;
const F=[['artist','Sanatçı',1],['title','Albüm',1],['year','Yıl'],['genre','Tür'],['label','Plak şirketi'],['catno','Katalog no'],['format','Format'],['country','Ülke'],['cond','Kondisyon (plak)','sel'],['sleeve','Kondisyon (kapak)','sel'],['price','Alış fiyatı (₺)'],['from','Nereden aldın']];
const COND=['','M','NM','VG+','VG','G+','G','F','P'];
function openForm(id){
  const r=id?state.recs.find(x=>x.id===id):null;
  draft=r?{...r}:{id:newId(),format:'LP'};
  const f=$('#frm');
  f.innerHTML=`<form id="ff" novalidate><button class="x" type="button" data-act="close" aria-label="Kapat">×</button><h2>${r?'Plağı düzenle':'Yeni plak'}</h2>
  <div class="fg">
   <label class="btn red cam"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>Fotoğrafını çek, bilgileri getirsin<input type="file" id="snap" accept="image/*" capture="environment" hidden></label>
   <p class="hint">Arka kapaktaki barkodu çekersen baskıyı birebir bulur. Barkod yoksa ön kapağı çek, üstündeki yazıdan arar.</p>
   <div class="srch"><input id="mq" type="search" enterkeyhint="search" placeholder="Plak ara: sanatçı, albüm ya da barkod" aria-label="Plak ara"><button class="btn pri" type="button" id="mqBtn">Ara</button></div>
   <p class="hint" id="mqMsg">Bulduğun baskıya dokun; kapak, yıl, plak şirketi ve parçalar dolar. İstersen elle de doldurabilirsin.</p>
   <div class="res" id="res"></div>
   <div class="up"><div id="pv">${cover(draft)}</div><div><label class="btn" style="display:inline-flex;align-items:center">Kapak fotoğrafı çek / seç<input type="file" id="img" accept="image/*" hidden></label></div></div>
  ${F.map(([k,l,req])=>req==='sel'?`<label>${l}<select name="${k}">${COND.map(c=>`<option${(draft[k]||'')===c?' selected':''}>${c}</option>`).join('')}</select></label>`:`<label>${l}<input name="${k}" value="${esc(draft[k]||'')}" ${req?'required':''} ${k==='year'||k==='price'?'inputmode="numeric"':''} autocomplete="off"></label>`).join('')}
  <label class="w">Parça listesi (her satıra bir parça)<textarea name="tracks" rows="5">${esc(draft.tracks||'')}</textarea></label>
  <label class="w">Notlar<textarea name="notes" rows="3">${esc(draft.notes||'')}</textarea></label></div>
  <div class="acts" style="padding:18px 0 0"><button class="btn" type="button" data-act="close">Vazgeç</button><button class="btn pri" type="submit">Kaydet</button></div></form>`;
  f.showModal();
}
const formVals=()=>{const fd=new FormData($('#ff'));for(const [k,v] of fd)if(typeof v==='string')draft[k]=v.trim();return draft};
function setField(k,v){const el=$('#ff').elements[k];if(el&&v!=null&&v!==''){el.value=String(v);draft[k]=String(v)}}
$('#frm').addEventListener('click',e=>{
  const f=$('#frm');if(e.target===f||e.target.closest('[data-act=close]'))return f.close();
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
  e.preventDefault();formVals();
  if(!draft.artist||!draft.title){toast('Sanatçı ve albüm adı gerekli');return}
  const {_blob,_preview,...rec}=draft;rec.added=rec.added||Date.now();
  try{
    if(_blob){await putCover(rec.id,_blob);rec.hasCover=true;if(urls.has(rec.id))URL.revokeObjectURL(urls.get(rec.id));urls.set(rec.id,_preview)}
    await putRec(rec);
    const i=state.recs.findIndex(x=>x.id===rec.id);i<0?state.recs.push(rec):state.recs[i]=rec;
    $('#frm').close();render();toast('Kaydedildi');buzz();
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
  const r=await fetch(MB+path+(path.includes('?')?'&':'?')+'fmt=json',{headers:{Accept:'application/json'}});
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
async function byBarcode(code){
  const j=await mb('release?limit=25&query='+encodeURIComponent('barcode:'+code));
  let l=j.releases||[];
  if(!l.length&&code.length===12){const k=await mb('release?limit=25&query='+encodeURIComponent('barcode:0'+code));l=k.releases||[]}
  if(!l.length&&code.length===13&&code[0]==='0'){const k=await mb('release?limit=25&query='+encodeURIComponent('barcode:'+code.slice(1)));l=k.releases||[]}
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
    draft.barcode=x.barcode||draft.barcode||'';draft.mbid=id;
    const tracks=(x.media||[]).flatMap(m=>(m.tracks||[]).map(t=>`${t.number||t.position}  ${t.title}`));
    if(tracks.length)setField('tracks',tracks.join('\n'));
    msg.textContent='Bilgiler dolduruldu. Kapak yükleniyor…';
    try{
      const r=await fetch(CAA+encodeURIComponent(id)+'/front-500');
      if(!r.ok)throw 0;
      await setCover(await r.blob());msg.textContent='Hazır. Kondisyon ve fiyatı ekleyip kaydedebilirsin.';
    }catch{
      if(draft._photo&&!draft._photoBack){await setCover(draft._photo);msg.textContent='Bilgiler dolduruldu. Kapak olarak çektiğin fotoğrafı koydum.'}
      else msg.textContent='Bilgiler dolduruldu; bu baskının kapağı bulunamadı, fotoğrafını çekebilirsin.'}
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
  try{const {data}=await w.recognize(blob);return data.text||''}finally{w.terminate()}
}
function cleanWords(t){
  const stop=new Set(['THE','AND','STEREO','MONO','RECORDS','RECORD','VINYL','SIDE','LP','RPM','WITH','FEAT','PRESENTS']);
  return [...new Set(t.replace(/[^\p{L}\p{N}' ]+/gu,' ').split(/\s+/).filter(w=>w.length>=3&&/\p{L}/u.test(w)&&!stop.has(w.toUpperCase())))].slice(0,10);
}
async function photoFind(file){
  const msg=$('#mqMsg'),res=$('#res');res.innerHTML='';
  let small;try{small=await shrink(file,1600)}catch(e){msg.textContent=e.message;return}
  draft._photo=await shrink(small,1000).catch(()=>small);draft._photoBack=false;
  $('#pv').innerHTML=cover(draft,URL.createObjectURL(small));
  if(!navigator.onLine){msg.textContent='Fotoğrafla bulmak için internet gerekiyor. Fotoğrafı kapak olarak koydum.';await setCover(draft._photo);return}
  try{
    msg.textContent='Barkod aranıyor…';
    const code=await readBarcode(small).catch(()=>'');
    if(code){
      draft._photoBack=true;$('#pv').innerHTML=cover(draft);
      msg.textContent=`Barkod okundu (${code}). Baskı aranıyor…`;
      const list=await byBarcode(code);
      if(list.length){if(list.length>1)showList(list.slice(1));draft.barcode=code;await pickId(list[0].id);if(list.length>1)msg.textContent+=' Aynı barkodlu başka baskılar aşağıda; seninki farklıysa dokun.';return}
      msg.textContent=`Barkod okundu (${code}) ama kayıtlı baskı bulunamadı. Ön kapağı çekip tekrar dene ya da elle doldur.`;$('#mq').value=code;return;
    }
    msg.textContent='Barkod yok, kapaktaki yazı okunuyor…';
    const text=await readText(small,p=>{msg.textContent=`Kapaktaki yazı okunuyor… %${p}`});
    const words=cleanWords(text);
    if(!words.length){msg.textContent='Kapakta okunabilir yazı bulunamadı. Arka kapaktaki barkodu çekmeyi dene ya da adını yaz.';return}
    $('#mq').value=words.join(' ');
    msg.textContent='Okunan yazıyla aranıyor…';
    const list=await byText(words.join(' '));
    if(!list.length){msg.textContent='Eşleşen plak bulunamadı. Arama kutusundaki yazıyı düzeltip Ara\'ya bas.';return}
    const top=list[0],second=list[1];
    if((top.score||0)>=95&&(!second||(second.score||0)<top.score)){showList(list.slice(1,8));await pickId(top.id);msg.textContent+=' Yanlışsa aşağıdan doğrusunu seç.';return}
    showList(list);msg.textContent='Kapaktan bulunan olası plaklar. Seninkine dokun.';
  }catch(err){msg.textContent=err.message||'Fotoğraftan bulunamadı.'}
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
    const j=JSON.parse(await file.text());if(j.app!=='plak-rafim'||!Array.isArray(j.records))throw new Error('Bu bir Plak Rafım yedeği değil');
    let n=0;
    for(const r of j.records){
      if(!r||typeof r.id!=='string'||!r.artist||!r.title)continue;
      const c=j.covers&&j.covers[r.id];
      if(c&&/^data:image\//.test(c)){const b=await (await fetch(c)).blob();await putCover(r.id,b);r.hasCover=true;urls.delete(r.id)}
      await putRec(r);n++;
    }
    await load();toast(`${n} plak geri yüklendi`);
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
  await load();toast(n?`${n} plak içe aktarıldı`:'Yeni plak bulunamadı');
});

/* ---------- events ---------- */
const pop=$('#pop'),menuBtn=$('#menuBtn');
function act(a){
  pop.hidden=true;menuBtn.setAttribute('aria-expanded','false');
  if(a==='add')openForm();else if(a==='imp')$('#csv').click();else if(a==='backup')backup();else if(a==='restore')$('#bak').click();
}
menuBtn.onclick=e=>{e.stopPropagation();pop.hidden=!pop.hidden;menuBtn.setAttribute('aria-expanded',String(!pop.hidden))};
document.addEventListener('click',e=>{
  if(e.target.closest('dialog'))return;
  const a=e.target.closest('[data-act]');if(a){act(a.dataset.act);return}
  if(!e.target.closest('.pop')){pop.hidden=true;menuBtn.setAttribute('aria-expanded','false')}
  const b=e.target.closest('[data-id]');
  if(b){if(b.classList.contains('sl')&&!b.classList.contains('on')){b.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'});return}openDet(b.dataset.id);return}
  if(e.target.id==='prev')step(-1);if(e.target.id==='next')step(1);
});
document.addEventListener('keydown',e=>{if(state.view!=='crate'||document.querySelector('dialog[open]')||e.target.matches('input,select,textarea'))return;if(e.key==='ArrowRight'){e.preventDefault();step(1)}if(e.key==='ArrowLeft'){e.preventDefault();step(-1)}});
$('#addBtn').onclick=()=>openForm();
let qt;$('#q').oninput=e=>{clearTimeout(qt);qt=setTimeout(()=>{state.q=e.target.value;render()},120)};
$('#genre').onchange=e=>{state.genre=e.target.value;render()};
$('#sort').onchange=e=>{state.sort=e.target.value;render()};
document.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{state.view=b.dataset.v;try{localStorage.setItem('plak-view',state.view)}catch{}render()});
window.addEventListener('resize',()=>requestAnimationFrame(tilt));

/* ---------- boot ---------- */
render();
(async()=>{
  try{idb=await openDB();await load()}
  catch{$('#status').textContent='Bu tarayıcı kayıt yapmaya izin vermiyor; gizli sekmede olabilirsin.';return}
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  if(!standalone&&/iPhone|iPad|Android/i.test(navigator.userAgent))$('#status').textContent='İpucu: Paylaş menüsünden "Ana Ekrana Ekle" ile uygulama gibi açabilirsin.';
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
}
