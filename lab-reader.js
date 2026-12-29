/* Orbit lab report reader. Everything runs on this device; the report is never uploaded or stored. */
(function(root){
"use strict";
const M = root.OrbitRules.MARKERS;
/* name patterns; "not" rejects look-alike tests on the same line */
const NAMES = {
  hba1c:{re:/\b(hb\s*a[1il]\s*c|a1c|glyc(osyl)?ated\s+ha?emoglobin|glycoha?emoglobin|ha?emoglobin\s+a1c)\b/i},
  fpg:{re:/\b(fbs|fpg|(blood\s+|plasma\s+|serum\s+)?(glucose|sugar)[\s,:(-]*(level\s*)?[\s(-]*fasting|fasting[\s-]*(blood|plasma|serum)?[\s-]*(glucose|sugar))\b/i,not:/post|random|\bpp\b|urine|average/i},
  ldl:{re:/(^|[^a-z])(ldl)\b([\s,.-]*c\b)?/i,not:/ratio|\/\s*hdl|hdl\s*\/|non[\s-]*ldl|vldl|apo/i},
  hdl:{re:/(^|[^a-z])(hdl)\b([\s,.-]*c\b)?/i,not:/ratio|\/\s*hdl|hdl\s*\/|non[\s-]*hdl/i},
  tg:{re:/\btriglycerides?\b/i,not:/ratio|\/\s*hdl/i},
  tc:{re:/\b(total\s+cholesterol|cholesterol[\s,:(-]*total|serum\s+cholesterol|cholesterol[\s,-]*serum|cholesterol)\b/i,not:/hdl|ldl|ratio/i},
  hb:{re:/\b(ha?emoglobin|hb)\b/i,not:/a1c|glyc|corpuscular|cell|mean|mch|electro|fetal|foetal|\ba2\b|urine/i},
  alt:{re:/\b(sgpt|alt|alanine\s+(amino)?\s*trans(aminase|ferase))\b/i,not:/ratio|ast\s*\/|sgot\s*\//i},
  ast:{re:/\b(sgot|ast|aspartate\s+(amino)?\s*trans(aminase|ferase))\b/i,not:/ratio|ast\s*\/\s*alt|sgot\s*\/\s*sgpt/i},
  egfr:{re:/\b(e[\s-]?gfr|(estimated\s+)?glomerular\s+filtration(\s+rate)?)\b/i},
  creat:{re:/\bcreatinine\b/i,not:/ratio|urine|urinary|clearance|gfr|kinase|\/\s*creat/i},
  b12:{re:/\b(vit(amin)?\.?[\s-]*b[\s-]*12|cyanocobalamin|cobalamin)\b/i,not:/active|holo/i},
  vitd:{re:/\b(25[\s-]*(oh|hydroxy)[\s-]*)?vit(amin)?\.?[\s-]*d3?\b([\s,(-]*(total|25[\s-]*\(?(oh|hydroxy)\)?\w*))*/i,not:/1\s*,\s*25|d2\b/i},
  ferritin:{re:/\bferritin\b/i,not:/transferrin/i},
  tsh:{re:/\b(tsh|thyroid[\s-]*stimulating[\s-]*hormone)\b/i}
};
const ORDER = Object.keys(NAMES);
const PROSE = /\b(of|above|below|more|greater|less|than|indicat\w*|target|goal|normal|non|pre-?diabet\w*|diabet\w*|risk|optimal|desirable|borderline|ideal|deficien\w*|insufficien\w*|sufficien\w*|if|is|should|age|years?|days?|weeks?|months?|high|low)\b/i;

const clean = s => String(s).replace(/[\u2010-\u2015\u2212]/g,"-").replace(/[\u00b5\u03bc]/g,"u").replace(/\u00b2/g,"2").replace(/\u2264/g,"<").replace(/\u2265/g,">").replace(/\s+/g," ").trim();
const num = s => parseFloat(/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? s.replace(/,/g,"") : s.replace(",","."));

function matchName(line){
  for(const k of ORDER){
    const n=NAMES[k], m=n.re.exec(line);
    if(m && m.index<=28 && !(n.not&&n.not.test(line))) return {k,end:m.index+m[0].length};
  }
  return null;
}
/* rest = text after the test name. Returns {v, raw, unit, ref, many} or null */
function readValue(k, restIn){
  const def=M[k];
  let rest=" "+restIn
    .replace(/1\.73\s*m?\s*(\^?2)?/gi," ").replace(/ckd[\s-]*epi([\s,-]*20\d\d)?|mdrd/gi," ")
    .replace(/\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{1,2}[\s-](jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,-]+\d{2,4}/gi," ")+" ";
  let ref=null;
  rest=rest.replace(/(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)/gi,(all,a,b)=>{
    const lo=+a, hi=+b; if(hi<=lo) return all;
    if(!ref) ref={lo,hi}; return " ~ ";
  });
  rest=rest.replace(/(<|>|up\s*to|less\s+than|more\s+than|greater\s+than)\s*=?\s*:?\s*(\d+(?:\.\d+)?)/gi,(all,op,a)=>{
    if(!ref) ref=/^(>|more|greater)/i.test(op)?{lo:+a,hi:null}:{lo:null,hi:+a}; return " ~ ";
  });
  const unparen=rest.replace(/\(([^)]*)\)/g,(all,x)=>/^\s*[\d.]+\s*$/.test(x)?all:" ".repeat(all.length));
  const re=/(^|[^\w.,])(\d+(?:[.,]\d+)*)(?!\d)/g; let m, vals=[];
  while((m=re.exec(unparen))) vals.push({s:m[2],i:m.index+m[1].length});
  if(!vals.length) return null;
  const first=vals[0], before=unparen.slice(0,first.i);
  if(before.includes("~")||PROSE.test(before)||before.trim().split(/\s+/).length>6) return null;
  if(/^0\d/.test(first.s)) return {bad:first.s};
  let v=num(first.s); if(!isFinite(v)) return null;
  /* unit: closest after the value, otherwise anywhere on the line */
  let unit=null, factor=null; const after=rest.slice(first.i+first.s.length);
  for(const txt of [after,rest]){
    let best=null;
    for(const [ur,f,name] of def.units){ const h=ur.exec(txt); if(h&&(!best||h.index<best.i)) best={i:h.index,f,name}; }
    if(best){ unit=best.name; factor=best.f; break; }
  }
  const conv=x=>x==null?null:factor==null?x:typeof factor==="function"?factor(x):x*factor;
  const r=x=>x==null?null:+x.toFixed(Math.max(def.dp,2));
  const val=+conv(v).toFixed(def.dp);
  if(ref) ref={lo:r(conv(ref.lo)),hi:r(conv(ref.hi))};
  return {v:val, raw:first.s, unit, ref, many:vals.length>1 && vals.slice(1).some(x=>num(x.s)!==v)};
}

/* lines: [{text, conf(number text)->0..100 | undefined, crop()}] */
function parseLines(lines, isOcr){
  const L=lines.map(l=>({...l,text:clean(l.text)})), found={};
  L.forEach((ln,i)=>{
    const hit=matchName(ln.text); if(!hit) return;
    let rest=ln.text.slice(hit.end), src=ln;
    /* two tests printed side by side: stop at the next test name */
    for(const k of ORDER){ if(k===hit.k) continue; const m=NAMES[k].re.exec(rest); if(m&&/\d/.test(rest.slice(0,m.index))) rest=rest.slice(0,m.index); }
    let got=readValue(hit.k,rest);
    if(!got && !/\d/.test(rest) && L[i+1] && !matchName(L[i+1].text)){ got=readValue(hit.k,L[i+1].text); src=L[i+1]; }
    if(got) (found[hit.k]=found[hit.k]||[]).push({...got,line:src===ln?ln.text:ln.text+" "+src.text,src});
  });
  const values={};
  for(const k in found){
    const d=M[k], ok=found[k].filter(c=>!c.bad && c.v>=d.min && c.v<=d.max);
    const shown=(ok[0]||found[k][0]);
    if(!ok.length){ values[k]={v:null,status:"blank",why:"Could not read this clearly",line:shown.line,src:shown.src}; continue; }
    let pool=ok; const same=(a,b)=>Math.abs(a.v-b.v)<=Math.max(a.v,b.v)*0.03;
    if(!pool.every(c=>same(c,pool[0]))){ const u=pool.filter(c=>c.unit); if(u.length) pool=u; }
    if(!pool.every(c=>same(c,pool[0]))){
      values[k]={v:null,status:"blank",why:"Found different values: "+[...new Set(pool.map(c=>c.v))].join(", "),line:shown.line,src:shown.src}; continue; }
    const c=pool.find(x=>x.unit&&x.ref)||pool.find(x=>x.unit)||pool[0], why=[];
    if(!c.unit) why.push("no unit found, assumed "+d.unit);
    else if(c.unit!==d.unit) why.push("converted from "+c.raw+" "+c.unit);
    if(c.many) why.push("more than one number on this line");
    if(isOcr){
      const conf=c.src.conf?c.src.conf(c.raw):0;
      if(conf<55){ values[k]={v:null,status:"blank",why:"The photo is unclear here",line:c.line,src:c.src}; continue; }
      if(conf<85) why.push("the photo is not fully clear here");
      if(["hba1c","hb","creat","tsh","vitd"].includes(k) && !/[.,]/.test(c.raw)) why.push("check for a missing decimal point");
    }
    if(isOcr&&!why.length) why.push("photos can be misread");
    values[k]={v:c.v,ref:c.ref,status:why.length?"check":"ok",why:why.join("; "),line:c.line,src:c.src,raw:c.raw};
  }
  return {values, date:findDate(L)};
}

const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
function datesIn(t){
  const out=[]; let m; const p=n=>String(n).padStart(2,"0");
  const push=(y,mo,d)=>{ y=+y; if(y<100) y+=2000; const dt=new Date(y,mo-1,d);
    if(dt.getMonth()===mo-1&&dt.getDate()===+d&&dt<=new Date()&&y>=2000) out.push(y+"-"+p(mo)+"-"+p(d)); };
  let re=/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4}|\d{2})\b/g; while((m=re.exec(t))) push(m[3],+m[2],+m[1]); /* day first */
  re=/\b(\d{4})-(\d{2})-(\d{2})\b/g; while((m=re.exec(t))) push(m[1],+m[2],+m[3]);
  re=/\b(\d{1,2})(?:st|nd|rd|th)?[\s\/-]*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,\/-]*(\d{4}|\d{2})\b/gi; while((m=re.exec(t))) push(m[3],MON[m[2].toLowerCase()],+m[1]);
  return out;
}
function findDate(L){
  for(const re of [/collect|drawn|sampl/i,/receiv|regist|report/i]){
    for(let i=0;i<L.length;i++){
      const m=re.exec(L[i].text); if(!m||/birth|dob/i.test(L[i].text.slice(m.index))) continue;
      const d=datesIn(L[i].text.slice(m.index)); if(d.length) return d[0];
    }
  }
  return null;
}

/* ---- libraries, loaded only when a report is opened ---- */
const base=new URL(".",location.href).href;
let pdfLib=null, ocr=null, ocrProgress=null;
async function getPdf(){
  if(!pdfLib){ pdfLib=await import(base+"pdf.min.mjs"); pdfLib.GlobalWorkerOptions.workerSrc=base+"pdf.worker.min.mjs"; }
  return pdfLib;
}
async function getOcr(){
  if(ocr) return ocr;
  if(!root.Tesseract) await new Promise((ok,no)=>{ const s=document.createElement("script"); s.src=base+"tesseract.min.js"; s.onload=ok; s.onerror=()=>{s.remove();no(new Error("load"));}; document.head.appendChild(s); });
  ocr=await root.Tesseract.createWorker("eng",1,{workerPath:base+"ocr-worker.min.js",corePath:base.replace(/\/$/,""),langPath:base.replace(/\/$/,""),workerBlobURL:false,cacheMethod:"none",
    logger:m=>{ if(ocrProgress&&m.status==="recognizing text") ocrProgress(m.progress); }});
  await ocr.setParameters({tessedit_pageseg_mode:"6",preserve_interword_spaces:"1"});
  return ocr;
}
async function closeOcr(){ if(ocr){ const o=ocr; ocr=null; try{ await o.terminate(); }catch(e){} } }

async function ocrCanvas(cv){
  const w=await getOcr(), {data}=await w.recognize(cv);
  return (data.lines||[]).map(l=>({
    text:l.text,
    conf:raw=>{ const hit=l.words.find(x=>x.text.includes(raw)); return hit?hit.confidence:Math.min(l.confidence,70); },
    /* name on top, value underneath, so both are large enough to read on a phone */
    crop:raw=>{ const b=l.bbox,pad=8,y=Math.max(0,b.y0-pad),h=Math.min(cv.height-y,b.y1-b.y0+pad*2), x0=Math.max(0,b.x0-pad), x1=Math.min(cv.width,b.x1+pad);
      const hit=raw&&l.words.find(x=>x.text.includes(raw)), cut=hit&&hit.bbox.x0-x0>(x1-x0)*0.2?Math.max(x0,hit.bbox.x0-pad*2):x1;
      const parts=cut<x1?[[x0,cut-x0],[cut,x1-cut]]:[[x0,x1-x0]], w=Math.max(...parts.map(q=>q[1])), k=Math.min(1.5,900/w), c=document.createElement("canvas");
      c.width=Math.max(1,w*k); c.height=Math.max(1,h*k*parts.length); const g=c.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,c.width,c.height);
      parts.forEach((q,i)=>g.drawImage(cv,q[0],y,q[1],h,0,i*h*k,q[1]*k,h*k)); return c.toDataURL("image/jpeg",.8); }
  }));
}
async function imageCanvas(file){
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=()=>no(new Error("image")); i.src=url; });
    const long=Math.max(img.naturalWidth,img.naturalHeight), k=long>2800?2800/long:long<1600?Math.min(2,1600/long):1;
    const c=document.createElement("canvas"); c.width=Math.round(img.naturalWidth*k); c.height=Math.round(img.naturalHeight*k);
    const g=c.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,c.width,c.height); g.drawImage(img,0,0,c.width,c.height); return c;
  } finally { URL.revokeObjectURL(url); }
}
function pdfLines(items){
  const rows=[];
  items.filter(i=>i.str&&i.str.trim()).forEach(i=>{
    const x=i.transform[4],y=i.transform[5],h=Math.abs(i.height)||Math.abs(i.transform[3])||8;
    let r=rows.find(q=>Math.abs(q.y-y)<Math.min(q.h,h)*0.45); if(!r){ r={y,h,it:[]}; rows.push(r); }
    r.it.push({x,w:i.width,s:i.str});
  });
  return rows.sort((a,b)=>b.y-a.y).map(r=>{
    let t="",end=null; r.it.sort((a,b)=>a.x-b.x).forEach(i=>{ t+=(end!=null&&i.x-end>r.h*0.15?" ":"")+i.s; end=i.x+i.w; }); return {text:t};
  });
}
/* returns {values,date,source}. Throws Error with message: password | badpassword | image | type | load | empty */
async function readReport(files, {password, onProgress=()=>{}}={}){
  let lines=[], isOcr=false;
  try{
    for(let fi=0;fi<files.length;fi++){
      const f=files[fi], isPdf=f.type==="application/pdf"||/\.pdf$/i.test(f.name);
      if(!isPdf && !/^image\//.test(f.type)) throw new Error("type");
      const label=files.length>1?`File ${fi+1} of ${files.length}: `:"";
      if(isPdf){
        onProgress(label+"opening the PDF");
        const lib=await getPdf(), task=lib.getDocument({data:await f.arrayBuffer(),password,isEvalSupported:false});
        let doc; try{ doc=await task.promise; }
        catch(e){ if(e&&e.name==="PasswordException") throw new Error(password?"badpassword":"password"); throw new Error("pdf"); }
        const n=Math.min(doc.numPages,20);
        for(let p=1;p<=n;p++){
          onProgress(label+`reading page ${p} of ${n}`);
          const page=await doc.getPage(p), tx=await page.getTextContent();
          if(tx.items.map(i=>i.str).join("").trim().length>60){ lines=lines.concat(pdfLines(tx.items)); continue; }
          isOcr=true; ocrProgress=q=>onProgress(label+`page ${p} of ${n} is a scan, reading it: ${Math.round(q*100)}%`);
          const vp0=page.getViewport({scale:1}), vp=page.getViewport({scale:Math.min(3,2600/Math.max(vp0.width,vp0.height))});
          const c=document.createElement("canvas"); c.width=vp.width; c.height=vp.height;
          await page.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;
          lines=lines.concat(await ocrCanvas(c));
        }
        await task.destroy();
      } else {
        isOcr=true; onProgress(label+"getting the photo reader ready");
        ocrProgress=q=>onProgress(label+`reading the photo: ${Math.round(q*100)}%`);
        lines=lines.concat(await ocrCanvas(await imageCanvas(f)));
      }
    }
  } finally { ocrProgress=null; await closeOcr(); }
  const res=parseLines(lines.map(l=>({conf:()=>100,...l})),isOcr);
  if(!Object.keys(res.values).length) throw new Error("empty");
  for(const k in res.values){ const x=res.values[k]; if(x.src&&x.src.crop) x.crop=x.src.crop(x.raw); delete x.src; delete x.raw; }
  return {...res, source:isOcr?"photo or scan":"PDF"};
}
root.OrbitLab={readReport,parseLines,datesIn};
})(window);
