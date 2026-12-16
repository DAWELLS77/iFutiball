"use strict";
(()=>{
  const M=window.ML,U=M.ui;
  M.monthInfo=(s=M.state)=>{
    // Numérotation continue dans la carrière, y compris après une nomination.
    const matches=M.rows("matches",s).filter(x=>x.fixtureId).sort((a,b)=>a.journeySeq-b.journeySeq||a.at-b.at);
    return {matches,count:matches.length,month:Math.floor(matches.length/4)+1,progress:matches.length%4};
  };
  M.onMatch=(s,m)=>{
    m.journeySeq=Math.max(0,...s.matches.filter(x=>x.id!==m.id&&x.fixtureId).map(x=>x.journeySeq||0))+1;
    const {matches,count}=M.monthInfo(s);
    if(count%4===0){
      const month=count/4;
      M.once("month:"+month,()=>{
        const ids=matches.slice(-4).map(r=>r.id);
        M.add(s,"events",{kind:"month",month,matchIds:ids,seasonId:m.seasonId,at:Date.now()},"month:"+month);
        M.note(s,`Mois ${month} clôturé : quatre matchs personnels enregistrés.`);
        M.onVoteMonth?.(s,month,ids);
      });
    }
    M.mercatoClock?.(s);
  };
  M.monthPanel=()=>{
    const {month,progress}=M.monthInfo();
    return U.card("Calendrier mensuel",U.p(`Mois ${month} — match ${progress}/4 enregistré(s)`),
      U.actions(U.button("Ouvrir le calendrier mensuel",()=>M.go("months")),U.button("Votes mensuels",()=>M.go("votes"))));
  };
  M.register({id:"months",title:"Calendrier mensuel",icon:"🗓",order:13,render(n){
    n.append(M.monthPanel(),U.p("L’ordre de saisie des matchs personnels fixe les groupes de quatre. Une correction de score ne déplace pas un match."));
    for(const x of M.rows("events").filter(x=>x.kind==="month").sort((a,b)=>b.month-a.month))
      n.append(U.card(`Mois ${x.month} · clôturé`,...x.matchIds.map(id=>{
        const r=M.find("matches",id);return U.p(r?`${M.club(r.homeId)} ${r.hg}–${r.ag} ${M.club(r.awayId)}`:M.unknown);
      })));
  }});
})();
