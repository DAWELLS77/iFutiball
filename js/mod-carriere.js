"use strict";
(()=>{
  const M=window.ML,U=M.ui;
  function start(s,clubId,label,cause){
    M.guard(typeof M.beginSeason==="function","Le module de création du manager est nécessaire.");
    const p=M.beginSeason(s,clubId,label);
    M.objectives?.(s,p);M.financeSeed?.(s,p);
    M.note(s,cause+" · "+M.club(clubId,s));return p;
  }
  M.register({id:"career",title:"Ma carrière",icon:"🧥",order:19,render(n){
    const r=M.manager(),sn=M.season(),c=M.c(),me=M.find("clubs",sn.clubId);
    const info=U.card(`${r.first} ${r.last}`,U.p(`${M.text(r.nation)} · ${M.text(r.age)} ans · ${M.text(r.pathName)}`),
      U.p(`Formation : ${M.text(r.formation)} · Philosophie : ${M.text(r.philosophy)} · Style : ${M.text(r.style)}`),
      U.p(`Joueur préféré : ${M.text(r.favorite)} · Capitaine préféré : ${M.text(r.captain)} · Profil : ${M.text(r.type)}`),
      U.p(`En poste depuis le ${M.date(sn.startedAt)} · ${M.club(sn.clubId)} · ${sn.name}`));
    if(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.photo||"")){
      const img=U.el("img");img.src=r.photo;img.className="avatar";img.alt="Photo de l’entraîneur";info.prepend(img);
    }
    n.append(info,U.details("Indicateurs sur 100",...Object.entries(r.gauges||{}).map(([k,v])=>U.p(`${M.gaugeNames[k]||k} : ${v}`))),
      U.form([["name","Nom de la carrière","text",c.name,true]],v=>M.edit(s=>{
        const name=v.name.trim();M.guard(name.length&&name.length<=90,"Nom requis (90 caractères maximum).");M.c(s).name=name;
      })),
      U.actions(U.button("Changer de carrière",()=>{M.state=null;M.go("home")}),U.button("Championnats et clubs",()=>M.go("championships")),
        U.button("Mois et votes",()=>M.go("months")),U.button("Mercato",()=>M.go("mercato"))));
    n.append(U.details("CV et archives des périodes",...([...M.rows("seasons")].sort((a,b)=>b.startedAt-a.startedAt).map(x=>{
      const matches=M.rows("matches").filter(m=>m.seasonId===x.id&&m.fixtureId);
      return U.p(`${M.club(x.clubId)} · ${x.name} · ${M.date(x.startedAt)} → ${x.endedAt?M.date(x.endedAt):"en cours"} · ${matches.length} match(s) renseigné(s)`);
    }))));
    n.append(U.details("Ouvrir la saison suivante",U.form([["label","Nom de la nouvelle saison","text",`Saison ${M.rows("seasons").length+1}`,true]],async v=>{
      M.guard(v.label.trim(),"Donnez un nom à la saison.");
      if(await U.confirm("Archiver cette période et ouvrir une nouvelle saison avec 10 objectifs simulés ?"))await M.edit(s=>{
        M.once("next-season:"+sn.id,()=>start(s,me.id,v.label.trim(),"Nouvelle saison"));
      });
    },"Ouvrir la saison")));
    const ms=M.mine?.()||[], stats=M.standings?.().find(x=>x.id===me.id);
    const rankGoal=M.rows("objectives").find(o=>o.seasonId===sn.id&&o.group==="Direction"&&o.metric==="rank");
    const awardCount=M.rows("awards").filter(a=>a.kind==="manager"&&a.winnerId===r.id).length;
    const signal=Math.min(100,(r.gauges.rep??0)+Math.min(12,ms.length)+Math.min(10,awardCount*2)
      +(ms.length>=4&&stats?.p?Math.min(8,Math.round(stats.pts/stats.p*2)):0)
      +(ms.length>=4&&stats?.p&&!stats.tie&&rankGoal&&stats.rank<=rankGoal.target?4:0));
    const realOffer=U.details("Enregistrer une offre connue",U.p("Aucune offre réelle n’est générée par l’application. Le signal ci-dessous est une estimation simulée."),
      U.form([["club","Club qui vous a fait une offre",M.rows("clubs").filter(x=>x.id!==me.id&&!M.find("championships",M.find("divisions",x.divisionId)?.championshipId)?.archived).map(x=>[x.id,x.name])],
        ["proof","Origine ou détail de l’offre constatée","text","",true]],v=>M.edit(s=>{
        M.guard(M.find("clubs",v.club,s)&&v.club!==me.id&&v.proof.trim(),"Club et détail requis.");
        M.guard(!s.events.some(x=>x.kind==="offer"&&x.fromSeason===sn.id&&x.clubId===v.club&&x.status==="pending"),"Cette offre est déjà enregistrée.");
        M.add(s,"events",{kind:"offer",fromSeason:sn.id,clubId:v.club,source:v.proof.trim(),status:"pending",at:Date.now()});
      }),"Enregistrer l’offre"));
    const near=ms.length>=4?M.rows("clubs").filter(x=>x.id!==me.id&&x.reputation<=signal&&x.reputation>=signal-12).slice(0,8):[];
    n.append(U.card("Marché des entraîneurs · simulation",U.p(`Signal : ${signal}/100 · ${ms.length} match(s) saisi(s) · ${awardCount} récompense(s) interne(s) du coach.`),
      U.p(near.length?"Prestige compatible, sans offre : "+near.map(x=>x.name).join(", "):"Pas de club proposé sur les données disponibles."),realOffer));
    for(const o of M.rows("events").filter(x=>x.kind==="offer"&&x.status==="pending"&&x.fromSeason===sn.id))n.append(U.card("Offre renseignée · "+M.club(o.clubId),U.p(o.source),
      U.actions(U.button("Accepter et changer de club",async()=>{
        if(await U.confirm("Accepter cette offre, archiver le poste actuel et confirmer les objectifs simulés du nouveau club ?"))await M.edit(s=>{
          M.once("appointment:"+o.id,()=>{
            M.find("events",o.id,s).status="accepted";
            start(s,o.clubId,`Nomination ${M.rows("seasons",s).length+1}`,"Communiqué fictif : nouvelle nomination");
            M.bump(M.manager(s),"rep",1,"Changement de club confirmé");
          });
        });
      },"primary"),U.button("Refuser",async()=>{
        if(await U.confirm("Refuser définitivement cette offre ?"))await M.edit(s=>{
          M.once("refuse-offer:"+o.id,()=>{M.find("events",o.id,s).status="refused";M.note(s,"Offre refusée · "+M.club(o.clubId,s))});
        });
      }))));
  }});
})();
