"use strict";
(()=>{
  const M=window.ML,U=M.ui;
  const sections=[["home","Accueil"],["career","Ma carrière"],["calendar","Calendrier"],["results","Résultats"],["table","Classement"],["players","Effectif"],["scorers","Buteurs et passeurs"],["board","Direction"],["press","Conférences de presse"],["events","Événements"],["objectives","Objectifs"],["history","Historique"],["settings","Paramètres"]];
  const version="1.0.0";let page="home",busy=false;
  const main=()=>document.querySelector("#main");
  const signal=v=>document.querySelector("#save").textContent=v;
  const ops=s=>M.db.stores.flatMap(store=>s[store].map(row=>({store,row})));
  const fresh=()=>Object.fromEntries(M.db.stores.map(t=>[t,[]]));
  M.tabs=()=>{
    const nav=document.querySelector("#nav");nav.replaceChildren();
    for(const [id,label] of (M.state?sections:[["home","Accueil"],["settings","Paramètres"]])){
      const b=U.button(label,()=>M.go(id));if(page===id)b.setAttribute("aria-current","page");nav.append(b);
    }
  };
  M.go=(id,focus=true)=>{
    page=id;M.render();if(focus)main().focus({preventScroll:true});
    if(focus)window.scrollTo(0,0);
  };
  M.render=()=>{
    M.tabs();const n=main(), m=M.modules.get(page);
    n.replaceChildren(U.el("h1",sections.find(x=>x[0]===page)?.[1]||m?.title||"iFùtiball League"));
    try{
      if(page==="home"){M.state?dash(n):landing(n);return}
      if(page==="settings"){settings(n);return}
      if(page==="history"&&M.state){history(n);return}
      if(!m||(!M.state&&page!=="new"))n.append(U.p("En préparation"));
      else m.render(n);
    }catch(e){n.append(U.p("Écran indisponible : "+e.message,"bad"))}
  };
  M.edit=async(fn,redraw=true)=>{
    M.guard(M.state&&!busy,"Une sauvegarde est en cours ou aucune carrière n’est ouverte.");
    busy=true;const old=M.state, s=structuredClone(old);
    try{
      M.working(s);fn(s);
      M.c(s).updatedAt=Date.now();M.c(s).rev++;
      const changed=M.db.stores.flatMap(store=>{
        const before=new Map(old[store].map(x=>[x.id,x])), after=new Set(s[store].map(x=>x.id));
        return [...s[store].filter(r=>JSON.stringify(r)!==JSON.stringify(before.get(r.id))).map(row=>({store,row})),
          ...old[store].filter(r=>!after.has(r.id)).map(r=>({store,id:r.id}))];
      });
      await M.db.transaction(changed,[{id:M.c(old).id,rev:M.c(old).rev}]);
      M.state=s;signal("✓ Enregistré");if(redraw)M.render();
    }catch(e){signal("Écriture refusée");throw e}
    finally{M.working(null);busy=false}
  };
  M.create=async(name,fn)=>{
    M.guard(!busy,"Sauvegarde en cours.");busy=true;
    const s=fresh(), id=M.uid();
    s.careers.push({id,careerId:id,name,rev:0,createdAt:Date.now(),updatedAt:Date.now(),config:{}});
    try{
      M.working(s);M.seed(s);fn(s);
      await M.db.transaction(ops(s),[{id,rev:null}]);
      M.state=s;signal("✓ Enregistré");M.go("home");
    }finally{M.working(null);busy=false}
  };
  M.open=async id=>{
    M.guard(!busy,"Sauvegarde en cours.");busy=true;
    try{const s=await M.db.snapshot(id);M.guard(s.careers.length===1,"Carrière introuvable.");M.state=s;signal("");M.go("home")}
    finally{busy=false}
  };
  M.download=(name,text,type="application/json")=>{
    const url=URL.createObjectURL(new Blob([text],{type})),a=U.el("a");
    a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
  };
  function landing(n){
    n.append(U.p("Votre carrière d’entraîneur, à partir des matchs que vous jouez et renseignez."),
      U.actions(U.button("Nouvelle carrière",()=>M.go("new"),"primary"),U.button("Paramètres",()=>M.go("settings"))));
    const box=U.el("section");n.append(box);
    M.db.getAll("careers").then(rows=>{
      if(!box.isConnected)return;
      rows.sort((a,b)=>b.updatedAt-a.updatedAt);
      box.append(U.el("h2","Continuer"));
      if(!rows.length)box.append(U.p("Aucune carrière enregistrée."));
      for(const c of rows)box.append(U.card(c.name,U.p("Créée le "+M.date(c.createdAt)+" · Modifiée le "+M.date(c.updatedAt)),
        U.actions(U.button("Reprendre",()=>M.open(c.id),"primary"),U.button("Supprimer",async()=>{
          if(!await U.confirm(`Supprimer définitivement « ${c.name} » de cet appareil ?`))return;
          M.guard(!busy,"Sauvegarde en cours.");busy=true;
          try{
            const s=await M.db.snapshot(c.id);M.guard(s.careers.length,"Carrière introuvable.");
            await M.db.transaction(ops(s).map(o=>({store:o.store,id:o.row.id})),[{id:c.id,rev:c.rev}]);M.render();
          }finally{busy=false}
        },"danger"))));
    }).catch(e=>box.append(U.p("Lecture impossible : "+e.message,"bad")));
  }
  function dash(n){
    const c=M.c(),sn=M.season(),g=M.manager()?.gauges||{},d=M.find("divisions",sn?.divisionId);
    const fixtures=sn?M.rows("myFixtures").filter(x=>x.seasonId===sn.id).sort((a,b)=>a.order-b.order):[];
    const next=fixtures.find(f=>!M.rows("matches").some(x=>x.fixtureId===f.id));
    const mine=M.mine?.()||[],rank=M.standings?.().find(x=>x.id===sn?.clubId);
    n.append(U.p(c.name+" · "+M.club(sn?.clubId)+" · "+M.text(M.find("championships",d?.championshipId)?.name)+" / "+M.text(d?.name),"summary"),
      U.card("Banc de touche",U.p([M.manager()?.first,M.manager()?.last].filter(Boolean).join(" ")||M.unknown),
        U.p(`Réputation : ${M.text(g.rep)} · Direction : ${M.text(g.board)}`),
        U.p(`Journée suivante : ${M.text(next?.round)} · Adversaire : ${M.club(next?.oppId)}`),
        U.p(`Position provisoire : ${rank?.p?rank.rank+(rank.tie?" ex æquo":""):M.unknown} · Points : ${rank?.p?rank.pts:M.unknown}`),
        U.p(`${mine.length} match(s) personnel(s) enregistré(s) sur cette période.`)),
      U.card("Derniers résultats",...((mine.length?mine.slice(-5).reverse().map(r=>U.p(`${M.club(r.homeId)} ${r.hg}–${r.ag} ${M.club(r.awayId)}`)):[U.p(M.unknown)]))),
      U.card("Objectifs et événements",U.p(`${M.rows("objectives").filter(x=>x.seasonId===sn?.id).length} objectif(s) simulé(s) enregistré(s).`),
        ...M.rows("events").filter(x=>x.kind==="story").sort((a,b)=>b.at-a.at).slice(0,3).map(x=>U.p("Fiction · "+x.label)),
        U.actions(U.button("Objectifs",()=>M.go("objectives")),U.button("Événements",()=>M.go("events")))));
    if(M.monthPanel)n.append(M.monthPanel());
  }
  function history(n){
    for(const h of [...M.rows("history")].sort((a,b)=>b.at-a.at))n.append(U.card(h.label,U.p(M.date(h.at))));
    if(!M.rows("history").length)n.append(U.p("Aucun événement archivé."));
    n.append(U.details("Journal des jauges",...[...M.rows("gaugeLog")].sort((a,b)=>b.at-a.at).map(x=>
      U.p(`${M.date(x.at)} · ${M.gaugeNames[x.field]||x.field} : ${M.text(x.before)} → ${x.after} · ${x.cause}`))));
  }
  function validate(o){
    M.guard(o?.app==="ifutiball"&&o.schema===M.db.schema&&o.data,"Format non reconnu. L’ancien export Master League n’est pas compatible.");
    const d=o.data;
    for(const t of M.db.stores)M.guard(Array.isArray(d[t]),"Table manquante : "+t);
    M.guard(d.careers.length>0,"Sauvegarde vide : aucune restauration.");
    const ids=new Set(d.careers.map(c=>c.id));
    for(const c of d.careers)M.guard(typeof c.name==="string"&&c.name.trim()&&Number.isSafeInteger(c.rev)&&c.rev>=0&&c.config&&typeof c.config==="object","Carrière invalide.");
    for(const t of M.db.stores){
      const seen=new Set();
      for(const r of d[t]){
        M.db.valid(t,r);M.guard(ids.has(r.careerId)&&!seen.has(r.id),"Carrière étrangère ou identifiant en double.");seen.add(r.id);
      }
    }
    for(const c of d.careers){
      const own=(t,id)=>d[t].some(r=>r.id===id&&r.careerId===c.id);
      M.guard(own("seasons",c.seasonId)&&d.managers.filter(r=>r.careerId===c.id).length===1,"Saison ou entraîneur manquant.");
      for(const s of d.seasons.filter(r=>r.careerId===c.id))M.guard(own("clubs",s.clubId)&&own("divisions",s.divisionId),"Saison incohérente.");
      for(const r of d.matches.filter(r=>r.careerId===c.id)){
        M.guard(own("seasons",r.seasonId)&&own("clubs",r.homeId)&&own("clubs",r.awayId)&&r.homeId!==r.awayId&&(!r.fixtureId||own("myFixtures",r.fixtureId)),"Match incohérent.");
        M.num(r.hg,0,99);M.num(r.ag,0,99);
      }
    }
    return d;
  }
  function settings(n){
    n.append(U.p(`Version ${version} · IndexedDB · ${navigator.onLine?"Réseau détecté":"Hors connexion"}`),
      U.p(navigator.serviceWorker?.controller?"Cache hors ligne actif.":"Cache hors ligne non confirmé."),
      U.actions(U.button("Exporter toutes les carrières",async()=>{
        const data=await M.db.snapshot();M.guard(data.careers.length,"Aucune carrière à exporter.");
        M.download("ifutiball-sauvegarde.json",JSON.stringify({app:"ifutiball",schema:M.db.schema,data}));
      }),U.button("Vérifier la mise à jour",async()=>{
        const r=await navigator.serviceWorker?.getRegistration();M.guard(r,"Aucun service worker enregistré.");await r.update();U.toast("Vérification demandée. Rouvrez l’application après publication.");
      })));
    const file=U.el("input");file.type="file";file.accept=".json,application/json";file.setAttribute("aria-label","Fichier de sauvegarde");
    n.append(U.card("Restaurer une sauvegarde complète",U.p("Les carrières du fichier remplacent celles qui ont le même identifiant. Les autres sont conservées."),file,
      U.button("Analyser et restaurer",async()=>{
        M.guard(file.files[0],"Choisissez un fichier JSON.");
        const d=validate(JSON.parse(await file.files[0].text()));
        if(!await U.confirm(`Restaurer ${d.careers.length} carrière(s) et remplacer celles de mêmes identifiants ?`))return;
        M.guard(!busy,"Sauvegarde en cours.");busy=true;
        try{
          const now=await M.db.snapshot(), ids=new Set(d.careers.map(c=>c.id)), checks=d.careers.map(c=>({id:c.id,rev:now.careers.find(x=>x.id===c.id)?.rev??null}));
          const erase=ops(now).filter(o=>ids
