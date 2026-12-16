"use strict";
(()=>{
  const M=window.ML,U=M.ui;
  const answers=[
    ["collectif","Mettre en avant le collectif","cohesion",2],
    ["analyse","Expliquer les choix de façon factuelle","media",2],
    ["calme","Rappeler que le travail continue","pressure",2]
  ];
  const stories=[
    ["Supporters","La Tribune du Virage débat des choix d’équipe. Une partie du groupe préfère laisser du temps au projet.","fans",1],
    ["Vestiaire","Deux voix du vestiaire fictif réclament un échange sur les rôles du groupe.","cohesion",-1],
    ["Rumeur","Le Courrier du Banc évoque un possible intérêt extérieur. Aucune offre n’est confirmée.","media",1],
    ["Staff","Un atelier fictif a clarifié les responsabilités lors des entraînements.","identity",1],
    ["Supporters","Le collectif fictif Les Écharpes Bleues demande davantage de communication.","fans",-1]
  ];
  M.register({id:"press",title:"Conférences de presse",icon:"🎙",order:15,render(n){
    const sn=M.season(),mine=M.mine?.()||[];
    const next=M.rows("myFixtures").filter(x=>x.seasonId===sn.id).sort((a,b)=>a.order-b.order).find(f=>!mine.some(r=>r.fixtureId===f.id));
    const options=[["intro:"+sn.id,"Nomination · Que voulez-vous annoncer à votre arrivée ?"]];
    if(next)options.push(["pre:"+next.id,`Avant ${M.club(next.oppId)} · Sur quoi insistez-vous avant cette rencontre ?`]);
    for(const r of mine.slice(-5).reverse())options.push(["post:"+r.id,`Après ${M.club(r.homeId)} ${r.hg}–${r.ag} ${M.club(r.awayId)} · Que retenez-vous ?`]);
    n.append(U.p("Média et dialogues fictifs. Les scores cités sont ceux que vous avez saisis.","summary"));
    const available=options.filter(([id])=>!M.rows("press").some(x=>x.context===id));
    if(available.length)n.append(U.form([["context","Question du Courrier du Banc",available],["answer","Votre réponse",answers.map(x=>[x[0],x[1]])]],
      async v=>{if(await U.confirm("Enregistrer définitivement cette réponse et son effet de simulation ?"))await M.edit(s=>{
        const a=answers.find(x=>x[0]===v.answer), o=available.find(x=>x[0]===v.context);
        M.guard(a&&o,"Réponse ou conférence inconnue.");
        M.once("press:"+o[0],()=>{
          M.add(s,"press",{context:o[0],question:o[1],answer:a[1],fictitious:true,at:Date.now()});
          M.bump(M.manager(s),a[2],a[3],"Conférence fictive : "+a[1]);
          M.note(s,"Presse fictive · "+a[1]);
        });
      })},"Répondre"));
    else n.append(U.p("Aucune nouvelle conférence disponible."));
    for(const x of [...M.rows("press")].sort((a,b)=>b.at-a.at))n.append(U.card(x.question,U.p("Fiction · "+x.answer)));
  }});
  M.register({id:"events",title:"Événements",icon:"💬",order:15,render(n){
    const {count}=M.monthInfo?.()||{count:0};
    n.append(U.p("Toutes les histoires ci-dessous sont fictives. Elles n’affectent aucun score.","summary"));
    if(count>0&&!M.rows("events").some(e=>e.kind==="story"&&e.count===count))n.append(U.button("Consulter l’actualité du vestiaire",()=>M.edit(s=>{
      M.once("story:"+count,()=>{
        const a=stories[(count-1)%stories.length];
        M.add(s,"events",{kind:"story",count,label:a[0]+" · "+a[1],fictitious:true,at:Date.now()});
        M.bump(M.manager(s),a[2],a[3],"Événement fictif : "+a[0]);M.note(s,"Fiction · "+a[1]);
      });
    }),"primary"));
    const rows=M.rows("events").filter(x=>x.kind==="story").sort((a,b)=>b.at-a.at);
    if(!rows.length)n.append(U.p("Aucune histoire enregistrée. Une actualité peut être publiée après le premier match."));
    for(const r of rows)n.append(U.card(r.label,U.p("Fiction · "+M.date(r.at))));
  }});
})();
