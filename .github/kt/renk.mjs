// Device-like check: runs the app's own detRib colour path (plain <img>, then CORS retry, then fallback) in WebKit and Chromium.
// Prints ONLY cover number, which path worked, palette colours, and a match flag for two albums asked about. No titles, no addresses.
import * as pw from 'playwright';
import fs from 'fs';
const grab=(src,n)=>{const i=src.indexOf('function '+n+'(');if(i<0)return '';let j=src.indexOf('{',i),d=0;for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'&&!--d)return src.slice(i,k+1)}};
const lib=['ribCols','vivid','hslRgb'].map(n=>grab(fs.readFileSync('app.js','utf8'),n)).join('\n');
const recs=JSON.parse(fs.readFileSync('/tmp/r.json','utf8'));
for(const eng of ['webkit','chromium']){
 const b=await pw[eng].launch(),p=await b.newPage();
 await p.route('http://app.test/',r=>r.fulfill({body:'<html></html>',contentType:'text/html'}));
 await p.goto('http://app.test/');
 const res=await p.evaluate(async([lib,recs])=>{
  const R=new Function(lib+';return ribCols')();
  const hex=s=>{const m=String(s).match(/\d+/g);return m?'#'+m.slice(0,3).map(v=>(+v).toString(16).padStart(2,'0')).join(''):String(s)};
  const load=(u,cors)=>new Promise(r=>{const im=new Image();if(cors)im.crossOrigin='anonymous';im.onload=()=>r(im);im.onerror=()=>r(null);im.src=u});
  const out=[];for(const r of recs){const o={m:r.m||'',color:hex(r.color||'')};
    const a=await load(r.u,false);if(!a){o.yol='kapak yüklenmedi';out.push(o);continue}
    try{o.renk=R(a).map(hex).join(' ');o.yol='düz'}catch(e){o.hata1=String(e.name);
      const b=await load(r.u+(r.u.includes('?')?'&':'?')+'rib=1',true);
      if(!b)o.yol='CORS yüklenmedi → yedek';else try{o.renk=R(b).map(hex).join(' ');o.yol='CORS'}catch(e2){o.yol='CORS hata '+e2.name+' → yedek'}}
    out.push(o)}
  return out},[lib,recs]);
 res.forEach((r,i)=>console.log(eng+' #'+(i+1)+' '+JSON.stringify(r)));
 await b.close()}
