"use strict";
(()=>{
  const M=window.ML,U=M.ui;
  const settings=s=>({start:M.c(s).config.marketStart??4,length:M.c(s).config.marketLength??2});
  M.windowInfo=(s=M.state)=>{
    const {start,length}=settings(s),month=M.monthInfo?.(s).month??1;
    return {start,end:start+length-1,month,open:month>=start&&month<start+length};
  };
  M.mercatoClock=s=>{
    const w=M.windowInfo(s);
    if(w.month===w.start)M.once("market-open",()=>M.note(s,`Simulation · ouverture du mercato au mois ${w.start}.`));
    if(w.month===w.end+1)M.once("market-close",()=>M.note(s,`Simulation · fermeture du mercato après le mois ${w.end}.`));
  };
  M.transfer=(s,r,terms={})=>{
    const sn=M.season(s),p=M.find("players",r.playerId,s),cs=M.find("clubs",p?.clubId,s);
    M.guard(M.windowInfo(s).open&&sn.id===r.seasonId,"Mercato fermé ou demande d’une autre période.");
    M.guard(r.status==="accepted"&&p&&!p.archived&&cs&&p.clubId===r.fromId&&p.clubId!==sn.clubId,"Le dossier ou le club vendeur a changé.");
    M.guard(M.availability?.(p.id,s).ok!==false,"Joueur indisponible.");
    M.guard(r.clubOk===true,"L’accord du club vendeur n’a pas été confirmé.");
    return M.once("transfer:"+r.id,()=>{
      M.add(s,"transfers",{...terms,seasonId:sn.id,playerId:p.id,fromId:p.clubId,toId:sn.clubId,requestId:r.id,at:Date.now()});
      p.clubId=sn.clubId;r.status="done";
      if(terms.salary!=null){p.salary=terms.salary;p.bonuses=terms.bonuses}
      M.note(s,`Transfert confirmé · ${M.player(p.id,s)} · ${cs.name} → ${M.club(sn.clubId,s)}`);
    });
  };
  M.register({id:"mercato",title:"Mercato hivernal",icon:"🔁",order:18,render(n){
    const w=M.windowInfo(),sn=M.season();
    n.append(U.p(`Mois ${w.month} · fenêtre ${w.start} à ${w.end} · ${w.open?"Ouverte":"Fermée"}`,"summary"),
      U.p("Propositions fictives, joueurs réels de votre base. Un transfert enregistré nécessite votre confirmation."));
    if(M.monthInfo&&w.month<w.start)n.append(U.details("Configurer la fenêtre avant ouverture",U.form([
      ["start","Mois d’ouverture","number",w.start,true],["length","Durée en mois","number",w.end-w.start+1,true]],v=>M.edit(s=>{
        const now=M.windowInfo(s).month;M.guard(now<M.windowInfo(s).start,"Fenêtre déjà ouverte.");
        M.c(s).config.marketStart=M.num(v.start,now+1,60);M.c(s).config.marketLength=M.num(v.length,1,12);
      }))));
    if(w.open){
      const own=M.rows("players").filter(p=>p.clubId===sn.clubId&&!p.archived), players=M.rows("players").filter(p=>!p.archived&&p.clubId&&p.clubId!==sn.clubId);
      n.append(U.list(players,p=>`${M.player(p.id)} ${p.position} ${M.club(p.clubId)}`,p=>U.details(`${M.player(p.id)} · ${M.club(p.clubId)}`,
        U.p(`Poste : ${M.text(p.position)} · Niveau : ${M.text(p.level)}`),
        U.form([["source","Source fictive",[["direction","Direction"],["staff","Staff technique"]]],["mode","Type de dossier",[["free","Sans finances"],["paid","Avec négociation financière"]]]],
          v=>M.edit(s=>{
            M.guard(M.windowInfo(s).open,"Mercato fermé.");
            M.guard(!s.mercato.some(x=>x.playerId===p.id&&x.seasonId===sn.id&&!["done","refused","other"].includes(x.status)),"Un dossier est déjà ouvert pour ce joueur.");
            const count=own.filter(q=>M.key(q.position)&&M.key(q.position)===M.key(p.position)).length;
            const reason=v.source==="direction"?"Direction fictive : étudier une piste compatible avec la politique de recrutement."
              :`Staff fictif : ${p.position?`profil ${p.position}, ${count} joueur(s) de ce poste renseigné(s) au club`:"poste inconnu, profil à documenter"}.`;
            M.add(s,"mercato",{seasonId:sn.id,playerId:p.id,fromId:p.clubId,source:v.source,mode:v.mode,reason,status:"new",attempts:0,at:Date.now()});
          }),"Ouvrir le dossier"))));
    }
    const status={new:"Proposé",accepted:"Accepté pour étude",refused:"Refusé",other:"Autre profil demandé",later:"Reporté",done:"Validé"};
    for(const r of [...M.rows("mercato")].sort((a,b)=>b.at-a.at)){
      const b=[U.p(r.reason),U.p(`Statut : ${status[r.status]} · ${r.mode==="paid"?"Avec finances":"Sans finances"}`)];
      if(w.open&&r.seasonId===sn.id&&["new","later","accepted"].includes(r.status)){
        if(r.status!=="accepted")b.push(U.form([["decision","Votre décision",[["accepted","Accepter pour étude"],["refused","Refuser"],["other","Demander un autre profil"],["later","Reporter"]]]],v=>M.edit(s=>{
          const q=M.find("mercato",r.id,s);q.status=v.decision;M.note(s,`Mercato · ${status[v.decision]} · ${M.player(r.playerId,s)}`);
        }),"Enregistrer la décision"));
        else b.push(U.form([["yes","Je confirme l’accord du club vendeur","checkbox",r.clubOk]],v=>M.edit(s=>{M.find("mercato",r.id,s).clubOk=!!v.yes}),"Enregistrer l’accord"));
        if(r.status==="accepted"&&r.mode==="free")b.push(U.button("Valider le transfert sans finances",async()=>{
          if(await U.confirm(`Valider le transfert de ${M.player(r.playerId)} ?`))await M.edit(s=>M.transfer(s,M.find("mercato",r.id,s),{mode:"free"}));
        },"primary"));
        if(r.status==="accepted"&&r.mode==="paid")b.push(M.negotiation?.(r)||U.p("Négociation financière · En préparation"));
      }
      n.append(U.details(M.player(r.playerId)+" · "+status[r.status],...b));
    }
  }});
})();
