"use strict";
(()=>{
  const M=window.ML;
  M.uid=()=>globalThis.crypto?.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(36)).join("-");
  M.state=null;M.modules=new Map();M.register=m=>M.modules.set(m.id,m);
  M.unknown="Non renseigné";
  M.text=v=>v===null||v===undefined||v===""?M.unknown:String(v);
  M.key=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().replace(/\s+/g," ").toLowerCase();
  M.id=(s,k)=>s.careers[0].id+"~"+(k||M.uid());
  M.rows=(t,s=M.state)=>s?.[t]||[];
  M.find=(t,id,s=M.state)=>M.rows(t,s).find(r=>r.id===id);
  M.c=(s=M.state)=>s?.careers[0];
  M.season=(s=M.state)=>M.find("seasons",M.c(s)?.seasonId,s);
  M.manager=(s=M.state)=>M.rows("managers",s)[0];
  M.club=(id,s=M.state)=>M.find("clubs",id,s)?.name||M.unknown;
  M.player=(id,s=M.state)=>{const p=M.find("players",id,s);return p?[p.first,p.name].filter(Boolean).join(" "):M.unknown};
  M.add=(s,t,data,k)=>{
    const id=M.id(s,k), old=M.find(t,id,s);
    if(old)return old;
    const row={...data,id,careerId:M.c(s).id};s[t].push(row);return row;
  };
  M.note=(s,label,data={})=>M.add(s,"history",{...data,label,at:Date.now(),seasonId:M.season(s)?.id});
  M.date=n=>Number.isFinite(n)?new Date(n).toLocaleDateString("fr-FR"):M.unknown;
  M.guard=(ok,msg)=>{if(!ok)throw Error(msg)};
  M.num=(v,min,max,int=true)=>{
    M.guard(String(v??"").trim()!=="","Valeur numérique manquante.");
    const n=Number(v);M.guard(Number.isFinite(n)&&(!int||Number.isInteger(n))&&n>=min&&n<=max,`Valeur attendue : ${min} à ${max}.`);return n;
  };
  M.gaugeNames={rep:"Réputation mondiale",board:"Confiance de la direction",fans:"Confiance des supporters",media:"Crédibilité médiatique",lead:"Leadership",room:"Gestion du vestiaire",tactics:"Compétences tactiques",dev:"Développement des joueurs",comm:"Communication",pressure:"Gestion de la pression",cohesion:"Cohésion du groupe",identity:"Identité tactique",quality:"Qualité du management",market:"Valeur sur le marché",moral:"Moral"};
  let draft;
  M.working=s=>{draft=s};
  M.logChange=(cible,champ,avant,apres,cause)=>{
    M.guard(draft,"Modification hors transaction.");
    if(avant!==apres)M.add(draft,"gaugeLog",{target:cible,field:champ,before:avant??null,after:apres,cause,at:Date.now()});
  };
  M.setGauge=(r,key,v,cause)=>{
    const g=r.gauges||(r.gauges={}), before=g[key], after=Math.max(0,Math.min(100,Math.round(v)));
    M.guard(Number.isFinite(after)&&cause,"Variation de jauge invalide.");
    M.logChange(r.id,key,before,after,cause);g[key]=after;
  };
  M.bump=(r,k,d,c)=>M.setGauge(r,k,(r.gauges?.[k]??50)+d,c);
  M.once=(key,fn)=>{
    M.guard(draft,"Action hors transaction.");
    const id=M.id(draft,"once:"+key);
    if(M.find("events",id,draft))return false;
    fn();M.add(draft,"events",{kind:"once",key,at:Date.now()},"once:"+key);return true;
  };
  M.parse=(line,sep)=>{
    const out=[];let v="",quote=false;
    for(let i=0;i<line.length;i++){
      const c=line[i];
      if(c==='"'){if(quote&&line[i+1]==='"'){v+='"';i++}else quote=!quote}
      else if(c===sep&&!quote){out.push(v.trim());v=""}else v+=c;
    }
    M.guard(!quote,"Guillemets non fermés.");out.push(v.trim());return out;
  };
  M.lines=text=>String(text??"").split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  const el=(tag,value,cls)=>{
    const n=document.createElement(tag);if(value!=null)n.textContent=value;if(cls)n.className=cls;return n;
  };
  let timer;
  function toast(msg){
    const n=document.querySelector("#toast");n.textContent=msg;clearTimeout(timer);timer=setTimeout(()=>n.textContent="",4200);
  }
  function button(label,action,cls){
    const b=el("button",label,cls);b.type="button";b.onclick=async()=>{
      b.disabled=true;try{await action()}catch(e){toast(e.message||String(e))}finally{b.disabled=false}
    };return b;
  }
  function confirm(msg){
    const d=el("dialog"), a=el("div",null,"actions");let yes=false;
    a.append(button("Annuler",()=>d.close()),button("Confirmer",()=>{yes=true;d.close()},"primary"));
    d.append(el("p",msg),a);document.body.append(d);
    return new Promise(ok=>{d.onclose=()=>{d.remove();ok(yes)};d.showModal()});
  }
  // Champ : [clé, libellé, type ou options, valeur, obligatoire].
  function form(fields,action,label="Enregistrer"){
    const f=el("form"), status=el("p",null,"bad");status.setAttribute("aria-live","polite");
    for(const [k,title,type="text",value,required=false] of fields){
      const l=el("label",title), n=el(Array.isArray(type)?"select":type==="textarea"?"textarea":"input");
      n.name=k;n.required=required;
      if(Array.isArray(type)){
        for(const item of type){const [v,t]=Array.isArray(item)?item:[item,item];const o=el("option",t);o.value=v;n.append(o)}
      }else if(type!=="textarea")n.type=type;
      if(type==="file")n.accept="image/jpeg,image/png,image/webp";
      else if(type==="checkbox")n.checked=!!value;
      else if(value!=null)n.value=value;
      l.append(n);f.append(l);
    }
    const b=el("button",label,"primary");b.type="submit";f.append(b,status);
    f.onsubmit=async e=>{
      e.preventDefault();b.disabled=true;status.textContent="";
      try{await action(Object.fromEntries(new FormData(f)),f)}catch(err){status.textContent=err.message||String(err)}finally{b.disabled=false}
    };
    return f;
  }
  function list(rows,label,render,filters=[]){
    const box=el("div"), bar=el("div",null,"actions"), out=el("div"), input=el("input");
    input.type="search";input.placeholder="Rechercher…";input.setAttribute("aria-label","Rechercher");
    const selectors=filters.map(([title,key,opts])=>{
      const n=el("select");n.setAttribute("aria-label",title);
      for(const [v,t] of [["",title],...opts]){const o=el("option",t);o.value=v;n.append(o)}
      n.onchange=draw;bar.append(n);return [n,key];
    });
    function draw(){
      const hits=rows.filter(r=>M.key(label(r)).includes(M.key(input.value))&&selectors.every(([n,k])=>!n.value||String(r[k]??"")===n.value));
      out.replaceChildren(el("p",`${hits.length} élément(s)`,"muted"),...hits.map(render));
    }
    input.oninput=draw;box.append(input,bar,out);draw();return box;
  }
  const card=(title,...nodes)=>{const n=el("section",null,"card");n.append(el("h3",title),...nodes);return n};
  const details=(title,...nodes)=>{const n=el("details");n.append(el("summary",title),...nodes);return n};
  const p=(v,c)=>el("p",v,c);
  const actions=(...nodes)=>{const n=el("div",null,"actions");n.append(...nodes);return n};
  M.ui={el,p,card,details,actions,button,confirm,form,list,toast};
})();
