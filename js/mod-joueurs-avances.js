"use strict";
(()=>{
  const M=window.ML,U=M.ui;
  const categories=["Musculaire","Élongation","Contracture","Entorse","Ligamentaire","Contusion","Cheville","Genou","Fatigue"];
  const levels=["Légère","Modérée","Importante","Grave"];
  const injuries=(id,s=M.state)=>M.rows("injuries",s).filter(x=>x.playerId===id).sort((a,b)=>b.start-a.start||b.at-a.at);
  M.availability=(id,s=M.state)=>{
    const x=injuries(id,s)[0];if(!x)return {label:"Disponible · aucune blessure signalée",ok:true};
    const d=(M.monthInfo?.(s).count||0)-x.start;
    if(d<x.duration)return {ok:false,label:["Légèrement blessé","Blessé","Gravement blessé","Gravement blessé"][x.severity]};
    if(d===x.duration)return {ok:false,label:"En reprise"};
    return {ok:true,label:d===x.duration+1?"De retour":"Disponible"};
  };
  M.playerPanel=r=>{
    const rel=(r.relations||[]).map(x=>U.p(`Relation avec ${M.player(x.playerId)} : ${x.label} · ${x.reason}`));
    const awards=M.rows("awards").filter(x=>x.winnerId===r.id);
    const panel=U.el("div");
    panel.append(U.p(`Disponibilité : ${M.availability(r.id).label} · Moral : ${M.text(r.gauges?.moral)}`),
      U.details("Blessures",...injuries(r.id).map(x=>U.p(`${x.category} · ${levels[x.severity]} · ${x.duration} match(s) · ${M.date(x.at)}`)),
        U.form([["category","Catégorie",categories],["sev","Gravité",levels.map((x,i)=>[i,x])],
          ["duration","Durée","number","",true],["unit","Unité",[["m","Matchs"],["p","Mois de 4 matchs"]]]],async v=>{
          if(!await U.confirm("Enregistrer cette blessure et calculer l’indisponibilité ?"))return;
          await M.edit(s=>{
            M.guard(M.availability(r.id,s).ok,"Une blessure est encore active ou le joueur est en reprise.");
            M.add(s,"injuries",{playerId:r.id,category:v.category,severity:M.num(v.sev,0,3),
              duration:M.num(v.duration,1,100)*(v.unit==="p"?4:1),start:M.monthInfo?.(s).count||0,at:Date.now()});
            M.note(s,"Blessure renseignée · "+M.player(r.id,s));
          });
        },"Enregistrer la blessure")),
      U.details("Moral et relations",...rel,U.form([["moral","Moral (simulation renseignée)","number",r.gauges?.moral,true],
        ["other","Relation facultative",[["","Aucune"],...M.rows("players").filter(p=>!p.archived&&p.id!==r.id).map(p=>[p.id,M.player(p.id)])]],
        ["label","Lien",["Entente","Neutre","Tension"]],["reason","Motif","text","",true]],v=>M.edit(s=>{
          const p=M.find("players",r.id,s), why=v.reason.trim();M.guard(why,"Un motif est nécessaire.");
          M.setGauge(p,"moral",M.num(v.moral,0,100),why);
          if(v.other){
            p.relations=(p.relations||[]).filter(x=>x.playerId!==v.other);
            p.relations.push({playerId:v.other,label:v.label,reason:why,at:Date.now()});
            M.note(s,`Relation déclarée · ${M.player(r.id,s)} / ${M.player(v.other,s)} · ${v.label} · ${why}`);
          }
        }))),
      U.details("Palmarès",...(awards.length?awards.map(a=>U.p(`${a.label} · mois ${a.month} · récompense interne`)):[U.p("Aucune récompense enregistrée.")])));
    return panel;
  };
  M.register({id:"advanced",title:"Fiches joueurs avancées",icon:"🩹",order:16,render(n){
    n.append(U.list(M.rows("players"),r=>M.player(r.id),r=>U.details(M.player(r.id),M.playerPanel(r))));
  }});
})();
