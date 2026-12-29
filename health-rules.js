/* Orbit health rules. Pure functions, no screens and no storage, so another app can reuse them.
   These thresholds have NOT yet been reviewed by a clinician. Review before anyone else uses them. */
(function(root){
"use strict";
const RULES_VERSION = "2026-12-29";

/* conv: multiply a value in that unit to get the main unit (functions where it is not a plain factor) */
const MARKERS = {
  hba1c:{label:"HbA1c",unit:"%",min:3,max:20,dp:1,group:"Blood sugar",units:[[/%/,1,"%"],[/mmol\s*\/\s*mol/i,x=>0.0915*x+2.15,"mmol/mol"]]},
  fpg:{label:"Fasting glucose",unit:"mg/dL",min:20,max:800,dp:0,group:"Blood sugar",units:[[/mg\s*\/\s*d[l1i]/i,1,"mg/dL"],[/mmol\s*\/\s*[l1]/i,18.016,"mmol/L"]]},
  tc:{label:"Total cholesterol",unit:"mg/dL",min:50,max:800,dp:0,group:"Lipids",units:[[/mg\s*\/\s*d[l1i]/i,1,"mg/dL"],[/mmol\s*\/\s*[l1]/i,38.67,"mmol/L"]]},
  ldl:{label:"LDL cholesterol",unit:"mg/dL",min:10,max:600,dp:0,group:"Lipids",units:[[/mg\s*\/\s*d[l1i]/i,1,"mg/dL"],[/mmol\s*\/\s*[l1]/i,38.67,"mmol/L"]]},
  hdl:{label:"HDL cholesterol",unit:"mg/dL",min:5,max:150,dp:0,group:"Lipids",units:[[/mg\s*\/\s*d[l1i]/i,1,"mg/dL"],[/mmol\s*\/\s*[l1]/i,38.67,"mmol/L"]]},
  tg:{label:"Triglycerides",unit:"mg/dL",min:20,max:5000,dp:0,group:"Lipids",units:[[/mg\s*\/\s*d[l1i]/i,1,"mg/dL"],[/mmol\s*\/\s*[l1]/i,88.57,"mmol/L"]]},
  hb:{label:"Haemoglobin",unit:"g/dL",min:3,max:25,dp:1,group:"Blood count",units:[[/g(m|ms|m%)?\s*(\/\s*d[l1i]|%)/i,1,"g/dL"],[/g\s*\/\s*[l1](?![a-z])/i,0.1,"g/L"]]},
  alt:{label:"ALT (SGPT)",unit:"U/L",min:1,max:5000,dp:0,group:"Liver",units:[[/i?u\s*\/\s*[l1]/i,1,"U/L"]]},
  ast:{label:"AST (SGOT)",unit:"U/L",min:1,max:5000,dp:0,group:"Liver",units:[[/i?u\s*\/\s*[l1]/i,1,"U/L"]]},
  creat:{label:"Creatinine",unit:"mg/dL",min:0.2,max:20,dp:2,group:"Kidney",units:[[/mg\s*\/\s*d[l1i]/i,1,"mg/dL"],[/umol\s*\/\s*[l1]/i,1/88.4,"umol/L"]]},
  egfr:{label:"eGFR",unit:"mL/min",min:2,max:200,dp:0,group:"Kidney",units:[[/m[l1]\s*\/\s*min/i,1,"mL/min"]]},
  b12:{label:"Vitamin B12",unit:"pg/mL",min:30,max:6000,dp:0,group:"Vitamins and thyroid",units:[[/(pg\s*\/\s*m[l1]|ng\s*\/\s*[l1](?![a-z]))/i,1,"pg/mL"],[/pmol\s*\/\s*[l1]/i,1.355,"pmol/L"]]},
  vitd:{label:"Vitamin D",unit:"ng/mL",min:2,max:250,dp:1,group:"Vitamins and thyroid",units:[[/ng\s*\/\s*m[l1]/i,1,"ng/mL"],[/nmol\s*\/\s*[l1]/i,1/2.496,"nmol/L"]]},
  ferritin:{label:"Ferritin",unit:"ng/mL",min:1,max:10000,dp:0,group:"Blood count",units:[[/(ng\s*\/\s*m[l1]|ug\s*\/\s*[l1](?![a-z]))/i,1,"ng/mL"]]},
  tsh:{label:"TSH",unit:"uIU/mL",min:0.001,max:200,dp:2,group:"Vitamins and thyroid",units:[[/(u?i?u\s*\/\s*m[l1]|mi?u\s*\/\s*[l1](?![a-z]))/i,1,"uIU/mL"]]}
};

/* Mifflin-St Jeor. "x" = sex not given: midpoint of the two results. */
function restingBurn({sex,age,height,weight}){
  const base = 10*weight + 6.25*height - 5*age;
  return Math.round(base + (sex==="m" ? 5 : sex==="f" ? -161 : -78));
}
/* CKD-EPI 2021, creatinine in mg/dL */
function egfrFrom(creat, age, sex){
  if(sex!=="m" && sex!=="f") return null;
  const k = sex==="f"?0.7:0.9, a = sex==="f"?-0.241:-0.302, r = creat/k;
  return Math.round(142*Math.pow(Math.min(r,1),a)*Math.pow(Math.max(r,1),-1.2)*Math.pow(0.9938,age)*(sex==="f"?1.012:1));
}

const CONDITIONS = {
  sugar_med:"Insulin or diabetes medicine", bp_med:"Blood pressure medicine", kidney:"Kidney disease",
  heart:"Heart disease", pregnant:"Pregnant or breastfeeding", ed:"Eating disorder, now or in the past", other:"Another condition or regular medicine"
};

/* values: {marker:{v, ref:{lo,hi}|null}}. Levels: urgent > doctor > watch > ok */
function assess(values, profile){
  const p = profile||{}, out = [], v = k => values[k] ? values[k].v : null;
  const male = p.sex==="m", female = p.sex==="f";
  const add = (level,marker,title,text)=>out.push({level,marker,title,text});
  const a1c=v("hba1c"), fpg=v("fpg"), tg=v("tg"), ldl=v("ldl"), hdl=v("hdl"), hb=v("hb"), tsh=v("tsh"), b12=v("b12"), vitd=v("vitd"), fer=v("ferritin");

  if(a1c!=null){
    if(a1c>=10) add("urgent","hba1c","HbA1c is very high","Contact a doctor today, sooner if you are very thirsty, vomiting, drowsy or losing weight.");
    else if(a1c>=6.5) add("doctor","hba1c","HbA1c is in the diabetes range","A doctor needs to confirm this, usually with a second test.");
    else if(a1c>=5.7) add("watch","hba1c","HbA1c is in the prediabetes range","Food, activity and sleep changes can help. Mention it at your next check-up.");
  }
  if(fpg!=null){
    if(fpg<54) add("urgent","fpg","Fasting glucose is very low","If you feel shaky, sweaty or confused now, take sugar and get medical help. Otherwise contact a doctor today.");
    else if(fpg<70) add("doctor","fpg","Fasting glucose is low","Check this with a doctor before changing how you eat.");
    else if(fpg>=250) add("urgent","fpg","Fasting glucose is very high","Contact a doctor today, sooner if you are very thirsty, vomiting or drowsy.");
    else if(fpg>=126) add("doctor","fpg","Fasting glucose is in the diabetes range","A doctor needs to confirm this, usually with a second test.");
    else if(fpg>=100) add("watch","fpg","Fasting glucose is above normal","This is the prediabetes range. Mention it at your next check-up.");
  }
  if(tg!=null){
    if(tg>=1000) add("urgent","tg","Triglycerides are extremely high","This can inflame the pancreas. Contact a doctor today, and get emergency care for severe stomach pain.");
    else if(tg>=500) add("doctor","tg","Triglycerides are very high","See a doctor soon. At this level treatment may be needed as well as diet.");
    else if(tg>=150) add("watch","tg","Triglycerides are above normal","Less sugar, refined carbs and alcohol usually helps.");
  }
  if(ldl!=null){
    if(ldl>=190) add("doctor","ldl","LDL cholesterol is very high","See a doctor. This can run in families and often needs more than diet.");
    else if(ldl>=130) add("watch","ldl","LDL cholesterol is above the ideal range","Your ideal level depends on your overall heart risk, so ask your doctor what to aim for.");
  }
  if(hdl!=null && hdl < (female?50:40)) add("watch","hdl","HDL cholesterol is low","Regular activity can help.");
  if(hb!=null){
    if(hb<8) add("urgent","hb","Haemoglobin is very low","Contact a doctor today, sooner if you are breathless, faint or have chest pain.");
    else if(hb<(female?11:male?13:12)) add("doctor","hb","Haemoglobin is low","A doctor should find the cause before you train hard or cut calories.");
    else if(female && hb<12) add("watch","hb","Haemoglobin is slightly low","Ask your doctor whether to check your iron.");
  }
  for(const k of ["alt","ast"]){
    const x=v(k); if(x==null) continue;
    const ref=values[k].ref, hi=ref&&ref.hi?ref.hi:40, L=MARKERS[k].label;
    if(x>hi*10) add("urgent",k,L+" is extremely high","Contact a doctor today. Avoid alcohol until then.");
    else if(x>hi*3) add("doctor",k,L+" is more than 3 times the upper limit","See a doctor soon. Avoid alcohol until then.");
    else if(x>hi) add("watch",k,L+" is above the upper limit","Fatty liver, alcohol, medicines or hard exercise can cause this. Mention it at your next check-up.");
  }
  let egfr=v("egfr"), est=false;
  if(egfr==null && v("creat")!=null && p.age){ egfr=egfrFrom(v("creat"),p.age,p.sex); est=egfr!=null; }
  if(egfr!=null){
    const t="eGFR is "+(est?"about ":"")+egfr;
    if(egfr<30) add("urgent","egfr",t+", which is very low","Contact a doctor today. Do not raise your protein intake.");
    else if(egfr<60) add("doctor","egfr",t+", which is low","See a doctor before changing your diet. Do not raise your protein intake.");
  }
  if(tsh!=null){
    if(tsh>10||tsh<0.1) add("doctor","tsh","TSH is well outside the usual range","See a doctor. Thyroid problems affect weight, energy and heart rate.");
    else if(tsh>4.5||tsh<0.4) add("watch","tsh","TSH is slightly outside the usual range","Ask your doctor whether to repeat it.");
  }
  if(b12!=null && b12<200) add("watch","b12","Vitamin B12 is low","Ask your doctor about treatment. Food alone may not be enough, especially if you are vegetarian.");
  if(vitd!=null){
    if(vitd<20) add("watch","vitd","Vitamin D is low","Ask your doctor about the right supplement dose.");
    else if(vitd>100) add("doctor","vitd","Vitamin D is very high","Check with a doctor before taking any more supplements.");
  }
  if(fer!=null && fer<30) add("watch","ferritin","Ferritin is low","This suggests low iron stores. Ask your doctor before starting iron.");

  /* anything else outside the lab's own printed range */
  const seen = new Set(out.map(o=>o.marker));
  for(const k in values){
    const x=values[k]; if(!MARKERS[k]||seen.has(k)||!x.ref) continue;
    if((x.ref.lo!=null&&x.v<x.ref.lo)||(x.ref.hi!=null&&x.v>x.ref.hi && k!=="hdl" && k!=="egfr"))
      add("watch",k,MARKERS[k].label+" is outside your lab's range","Mention it at your next check-up.");
  }
  const notes=[];
  if(a1c!=null && (out.some(o=>o.marker==="hb")||(fer!=null&&fer<30)))
    notes.push("Low haemoglobin or iron can make HbA1c misleading. Rely on fasting glucose and your doctor's view.");
  if(a1c!=null && fpg==null) notes.push("No fasting glucose found. HbA1c alone can mislead, so include both next time.");

  const holds = (p.conditions||[]).filter(c=>c!=="bp_med"&&CONDITIONS[c]).map(c=>CONDITIONS[c]);
  const rank={urgent:0,doctor:1,watch:2}; out.sort((a,b)=>rank[a.level]-rank[b.level]);
  const level = out.length ? out[0].level : "ok";
  const kidney = (p.conditions||[]).includes("kidney") || (egfr!=null && egfr<60);
  return {level, findings:out, notes, holds, kidney, planPaused: level==="urgent"||level==="doctor"||holds.length>0, rulesVersion:RULES_VERSION};
}
root.OrbitRules = {MARKERS, CONDITIONS, restingBurn, egfrFrom, assess, RULES_VERSION};
})(typeof window!=="undefined"?window:globalThis);
