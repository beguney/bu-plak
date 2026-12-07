// Runs the app's cover-colour code (old = main, new = this branch) on every cover in WebKit and Chromium.
// Prints ONLY cover number, a flag for albums asked about, which load path worked, and palette colours. No titles, no addresses.
import * as pw from 'playwright';
import fs from 'fs';
const grab=(src,n)=>{const i=src.indexOf('function '+n+'(');if(i<0)return '';let j=src.indexOf('{',i),d=0;for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'&&!--d)return src.slice(i,k+1)}};
const lib=f=>['ribCols','vivid','hslRgb'].map(n=>grab(fs.readFileSync(f,'utf8'),n)).join('\n');
const L=[lib('/tmp/old.js'),lib('app.js')];
const recs=JSON.parse(fs.readFileSync('/tmp/r.json','utf8'));
console.log('Kapak:',recs.length);
for(const eng of ['webkit','chromium']){
 const b=await pw[eng].launch(),p=await b.newPage();
 await p.route('http://app.test/',r=>r.fulfill({body:'<html></html>',contentType:'text/html'}));
 await p.goto('http://app.test/');
 const res=await p.evaluate(async([L,recs])=>{
  const F=L.map(l=>new Function(l+';return ribCols')());
  const hex=s=>{const m=String(s).match(/\d+/g);return m?'#'+m.slice(0,3).map(v=>(+v).toString(16).padStart(2,'0')).join(''):String(s)};
  const load=(u,cors)=>new Promise(r=>{const im=new Image();if(cors)im.crossOrigin='anonymous';im.onload=()=>r(im);im.onerror=()=>r(null);im.src=u});
  const out=[];for(const r of recs){const o={m:r.m||'',tint:hex(r.color||'')};
    let a=await load(r.u,false);if(!a){o.yol='yüklenmedi';out.push(o);continue}
    try{F[0](a);o.yol='düz'}catch(e){a=await load(r.u+(r.u.includes('?')?'&':'?')+'rib=1',true);o.yol=a?'CORS':'CORS yok'}
    if(a)try{o.eski=F[0](a).map(hex).join(' ');o.yeni=F[1](a).map(hex).join(' ')}catch(e){o.hata=e.name}
    out.push(o)}
  return out},[L,recs]);
 res.forEach((r,i)=>console.log(eng+' #'+(i+1)+' '+JSON.stringify(r)));
 fs.writeFileSync('/tmp/'+eng+'.json',JSON.stringify(res));
 await b.close()}
