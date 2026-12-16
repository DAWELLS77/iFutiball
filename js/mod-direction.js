"use strict";
(()=>{
  const M=window.ML,U=M.ui;
  M.objectives=(s,season)=>{
    const rep=M.find("clubs",season.clubId,s).reputation, d=M.find("divisions",season.divisionId,s);
    const size=season.teamIds.length, top=Math.min(size,rep>=88?4:rep>=78?8:14);
    const aim=d.code==="2div"&&rep>=80?"Viser la promotion":rep<78?"Viser le maintien":"Viser le haut du classement";
    const goals=[
      ["Direction",aim,"rank",d.code==="2div"&&rep>=80?Math.min(size,2):top],
      ["Direction","Atteindre 1,3 point par match","ppm",1.3],
      ["Direction","Marquer au moins un but par match en moyenne","gf",1],
      ["Direction","Encaisser au plus 1,5 but par match","ga",1.5],
      ["Supporters","Gagner au moins la moitié des matchs à domicile","home",.5],
      ["Supporters","Marquer au moins une fois par match à domicile en moyenne","homegf",1],
      ["Supporters","Atteindre 35 % de victoires","wins",.35],
      ["Supporters","Atteindre la première moitié du classement","rank",Math.max(1,Math.ceil(size/2))],
      ["Médias locaux","Atteindre 1,1 point par match","ppm",1.1],
      ["Médias locaux","Avoir une différence de buts non négative","gd",0]
    ];
    goals.forEach(([group,label,metric,target],i)=>M.add(s,"objectives",{seasonId:season.id,group,label,metric,target,simulated:true},"obj:"+season.id.split("~")[1]+":"+i));
    season.personality=rep>=88?"Exigeante":rep>=78?"Pragmatique":"Patiente";
  };
  M.resultEffect=(s,m)=>{
    M.once("direction:"+m.id,()=>{
      const me=M.season(s).clubId, mine=m.homeId===me?m.hg:m.ag, theirs=m.homeId===me?m.ag:m.hg;
      const w=Math.sign(mine-theirs), r=M.manager(s), cause="Premier enregistrement du match "+m.id.split("~")[1];
      const rank=M.standings?.(s).find(x=>x.id===me), count=M.mine?.(s).length||0;
      const target=s.objectives.find(o=>o.seasonId===m.seasonId&&o.group==="Direction"&&o.metric==="rank")?.target;
      const extra=count>=8&&rank?.p&&target&&rank.rank>target&&!rank.tie&&w<0?-1:0;
      M.bump(r,"board",w+extra,cause+(extra?" · objectif de classement provisoire sous la cible":""));
      M.bump(r,"fans",w,cause);M.bump(r,"pressure",w>0?1:0,cause);
      if(count>=8&&count%4===0)M.bump(r,"rep",w,cause);
      const sn=M.season(s), losing=(M.mine?.(s)||[]).slice(-8).filter(x=>x.homeId===me?x.hg<x.ag:x.ag<x.hg).length;
      sn.risk=count>=8&&losing>=6&&r.gauges.board<=30?"Ultimatum":r.gauges.board<=40?"Avertissement":"Pas d’alerte";
      if(sn.risk==="Ultimatum")M.once("ultimatum:"+sn.id,()=>M.note(s,"Simulation · La direction adresse un ultimatum après une série de défaites."));
    });
  };
  const active=()=>M.rows("objectives").filter(x=>x.seasonId===M.season()?.id);
  function progress(o){
    const sn=M.season(), ms=M.mine?.()||[], h=ms.filter(r=>r.homeId===sn.clubId), rank=M.standings?.().find(x=>x.id===sn.clubId);
    if(!ms.length)return M.unknown;
    const scores=ms.map(r=>r.homeId===sn.clubId?[r.hg,r.ag]:[r.ag,r.hg]);
    const avg=i=>scores.reduce((a,x)=>a+x[i],0)/ms.length;
    const val={rank:rank?.p&&!rank.tie?rank.rank:null,ppm:rank?.p?rank.pts/rank.p:null,gf:avg(0),ga:avg(1),
      wins:scores.filter(x=>x[0]>x[1]).length/ms.length,home:h.length?h.filter(r=>r.hg>r.ag).length/h.length:null,
      homegf:h.length?h.reduce((a,r)=>a+r.hg,0)/h.length:null,gd:rank?.p?rank.gd:null}[o.metric];
    if(val==null)return M.unknown;
    const ok=["rank","ga"].includes(o.metric)?val<=o.target:val>=o.target;
    return `${Number(val.toFixed(2))} / cible ${o.target} · ${ok?"dans la cible":"hors cible"} · provisoire`;
  }
  M.register({id:"objectives",title:"Objectifs",icon:"🎯",order:14,render(n){
    n.append(U.p("Objectifs simulés · suivi provisoire à partir des seuls résultats saisis.","summary"));
    if(!active().length)n.append(U.button("Confirmer les objectifs de cette période",async()=>{
      if(await U.confirm("Créer les 10 objectifs simulés ?"))await M.edit(s=>M.objectives(s,M.season(s)));
    }));
    for(const group of ["Direction","Supporters","Médias locaux"]){
      const goals=active().filter(o=>o.group===group);
      n.append(U.card(group,...goals.map(o=>U.p(`${o.label} — ${progress(o)}`))));
    }
  }});
  M.register({id:"board",title:"Direction",icon:"🏛",order:14,render(n){
    const sn=M.season();
    n.append(U.card(M.club(sn.clubId),U.p("Personnalité simulée : "+M.text(sn.personality)),
      U.p("Confiance : "+M.text(M.manager()?.gauges.board)),U.p("Risque simulé : "+(sn.risk||"Pas d’alerte")),
      U.p("Les corrections actualisent les faits sportifs, pas les décisions historiques déjà déclenchées."),
      U.actions(U.button("Voir les objectifs",()=>M.go("objectives")),U.button("Championnats et clubs",()=>M.go("championships")),
        U.button("Mercato",()=>M.go("mercato")),U.button("Finances et rivalités",()=>M.go("finance")))));
  }});
})();
