"use strict";
(()=>{
  const M=window.ML,U=M.ui;
  const money=n=>n==null?M.unknown:`${new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2}).format(n)} M€`;
  const round=n=>Math.round(n*100)/100;
  M.marketValue=l=>l==null||l<50?null:l===95?150:l===94?140:l>=91?130:l>=88?100:l>=80?round(50+(l-80)*40/7):round(1+(l-50)*49/29);
  const maxSalary=l=>l==null||l<50?null:l>=88?30:l>=80?15:5;
  const general=c=>c.code==="es-1-1"?500:c.code==="es-1-2"?350:Math.max(0,Math.min(500,Math.round(500*.70**((97-c.reputation)/10))));
  M.financeSeed=(s,sn)=>{
    const gen=general(M.find("clubs",sn.clubId,s)),rate=M.c(s).config.budgetRate??15;
    return M.add(s,"finance",{seasonId:sn.id,clubId:sn.clubId,general:gen,rate,budget:Math.round(gen*rate/100),wageCap:round(gen*.12),spent:0},"budget:"+sn.id.split("~")[1]);
  };
  const fin=(s=M.state)=>M.rows("finance",s).find(x=>x.seasonId===M.season(s)?.id);
  const payroll=(s,clubId)=>M.rows("players",s).filter(p=>p.clubId===clubId&&p.salary!=null).reduce((a,p)=>a+p.salary,0);
  const interest=["Très insatisfait","Peu convaincu","Hésitant","Intéressé","Très intéressé"];
  function offer(v,p){
    const max=maxSalary(p.level);M.guard(max,"Niveau sur 95 requis (50 minimum pour une estimation).");
    const n=(k,min,max)=>round(M.num(v[k],min,max,false));
    return {price:n("price",0,500),salary:n("salary",1,max),bonuses:{match:n("match",0,1),goal:n("goal",0,1),assist:n("assist",0,1),season:n("season",0,5)}};
  }
  function reserve(t){
    // Réserve prudentielle de ligue simulée : jusqu’à 46 présences,
    // hypothèses de 46 buts et 46 passes, et un prix de saison.
    return round(t.salary+46*(t.bonuses.match+t.bonuses.goal+t.bonuses.assist)+t.bonuses.season);
  }
  const fixedReserve=(s,club)=>round(payroll(s,club)+M.rows("players",s).filter(p=>p.clubId===club&&p.salary!=null&&p.bonuses)
    .reduce((a,p)=>a+reserve({salary:p.salary,bonuses:p.bonuses})-p.salary,0));
  function decision(s,r,t){
    const f=fin(s),p=M.find("players",r.playerId,s), a=M.manager(s), sn=M.season(s);
    M.guard(f,"Initialisez les finances dans Direction → Finances et rivalités.");
    const wage=reserve(t), room=round(f.wageCap-fixedReserve(s,sn.clubId));
    const pos=M.key(p.position), depth=s.players.filter(x=>x.clubId===sn.clubId&&!x.archived&&pos&&M.key(x.position)===pos).length;
    const rank=M.standings?.(s).find(x=>x.id===sn.clubId),target=s.objectives.find(x=>x.seasonId===sn.id&&x.group==="Direction"&&x.metric==="rank")?.target;
    const under=(rank?.p??0)>=4&&target&&rank.rank>target&&!rank.tie;
    if(t.price>round(f.budget-f.spent)||wage>room||a.gauges.board<25)return ["refused","Budget/salaires insuffisants ou confiance trop basse."];
    if(t.price>(M.marketValue(p.level)??0)*1.15||depth>=3||under)return ["conditions","Prix élevé, poste déjà couvert ou objectif provisoire non atteint : accord conditionnel."];
    return ["approved","Budget disponible et confiance suffisante."];
  }
  M.negotiation=r=>{
    const p=M.find("players",r.playerId), box=U.el("div"),max=maxSalary(p?.level), t=r.terms;
    box.append(U.p(`Valeur simulée : ${money(M.marketValue(p?.level))} · Salaire : ${max?`1 à ${max} M€/an`:M.unknown}`),
      U.p(`Tentatives : ${r.attempts}/3 · Intérêt : ${r.interest==null?M.unknown:interest[r.interest]}`));
    if(r.board)box.append(U.p(`Direction simulée : ${r.board==="approved"?"approuvée":r.board==="refused"?"refusée":"sous conditions"} · ${r.reasonBoard}`));
    if(r.attempts<3&&max)box.append(U.form([
      ["price","Prix d’achat (M€)","number",t?.price,true],["salary","Salaire annuel (M€)","number",t?.salary,true],
      ["match","Prime par match (M€)","number",t?.bonuses.match??0,true],["goal","Prime par but (M€)","number",t?.bonuses.goal??0,true],
      ["assist","Prime par passe (M€)","number",t?.bonuses.assist??0,true],["season","Prime joueur de la saison (M€)","number",t?.bonuses.season??0,true]
    ],async(v,f)=>{
      if(!await U.confirm("Soumettre cette proposition ? Elle comptera comme une tentative."))return;
      await M.edit(s=>{
        const q=M.find("mercato",r.id,s),player=M.find("players",q.playerId,s);
        M.guard(q.attempts<3&&q.status==="accepted"&&M.windowInfo(s).open,"Négociation indisponible.");
        const next=offer(v,player),[board,msg]=decision(s,q,next);
        let points=next.salary/maxSalary(player.level)>=.55?3:next.salary/maxSalary(player.level)>=.30?2:1;
        const prestige=M.find("clubs",M.season(s).clubId,s).reputation-M.find("clubs",q.fromId,s).reputation;
        if(prestige>=8)points++;if(prestige<=-8)points--;if(next.bonuses.match+next.bonuses.goal+next.bonuses.assist+next.bonuses.season>=.75)points++;
        if(q.terms&&reserve(next)<reserve(q.terms))points--;
        points=Math.min(4,Math.max(0,points));
        const old=q.interest;
        M.logChange(q.id,"Intérêt joueur · échelle 0–4",old,points,"Simulation : offre, prestige relatif et primes");
        Object.assign(q,{attempts:q.attempts+1,terms:next,board,reasonBoard:msg,interest:points,conditionsOk:false});
        M.note(s,`Négociation simulée · ${M.player(player.id,s)} · tentative ${q.attempts}/3`);
      });
    },"Soumettre une proposition"));
    for(const input of box.querySelectorAll("input[type=number]"))input.step="0.01";
    if(r.board==="conditions")box.append(U.button(r.conditionsOk?"Conditions déjà acceptées":"Accepter les conditions",async()=>{
      if(!r.conditionsOk&&await U.confirm("Accepter le prix et l’intégralité des engagements, sans dérogation au budget ?"))
        await M.edit(s=>{M.find("mercato",r.id,s).conditionsOk=true});
    }));
    if(t&&r.interest>=3&&["approved","conditions"].includes(r.board))box.append(U.button("Valider définitivement l’achat",async()=>{
      if(!await U.confirm(`Confirmer l’achat de ${M.player(r.playerId)} pour ${money(t.price)} ?`))return;
      await M.edit(s=>{
        const q=M.find("mercato",r.id,s),f=fin(s),[b]=decision(s,q,q.terms);
        M.guard(q.interest>=3&&(b==="approved"||b==="conditions"&&q.conditionsOk),"Conditions ou budgets non validés.");
        if(M.transfer(s,q,{...q.terms,mode:"paid"}))f.spent=round(f.spent+q.terms.price);
      });
    },"primary"));
    return box;
  };
  const historical=new Map([["es-1-1|es-1-2","El Clásico"],["es-1-1|es-1-3","Derby madrilène"],["es-1-6|es-1-7","Derby sévillan"]]);
  M.register({id:"finance",title:"Finances et rivalités",icon:"💶",order:20,render(n){
    const f=fin(),sn=M.season(), me=M.find("clubs",sn.clubId), rivals=M.rows("rivals").filter(x=>x.seasonId===sn.id);
    n.append(U.p("SIMULATION · Les montants ne sont ni des données réelles ni le prix final. Les salaires inconnus ne sont pas supposés nuls : le contrôle salarial porte sur les contrats renseignés ici.","summary"));
    if(!f)n.append(U.button("Initialiser le budget de la saison",()=>M.edit(s=>M.financeSeed(s,M.season(s)))));
    else n.append(U.card(me.name,U.p(`Budget général ${money(f.general)} · Saison ${money(f.budget)} (${f.rate} %) · Dépensé ${money(f.spent)} · Disponible ${money(round(f.budget-f.spent))}`),
      U.p(`Salaires connus ${money(payroll(M.state,sn.clubId))}/an · Réserve connue avec primes ${money(fixedReserve(M.state,sn.clubId))} · Enveloppe ${money(f.wageCap)}`),
      U.p("Réserve primes : 46 occurrences par prime de match, but et passe, plus une prime de saison. Ce sont des hypothèses, pas des paiements constatés.")));
    n.append(U.details("Budget des saisons suivantes",U.form([["rate","Part du budget général (10–20 %)","number",M.c().config.budgetRate??15,true]],v=>M.edit(s=>{
      M.c(s).config.budgetRate=M.num(v.rate,10,20);
    }))));
    const block=U.card("Rivalités de la période",U.p("Effet narratif seulement. Fixez les rivaux avant le premier match personnel."));
    for(const x of rivals)block.append(U.p(`${M.club(x.clubId)} · ${x.type}${x.label?" · "+x.label:""}`));
    if(!(M.mine?.()||[]).length)block.append(U.form([
      ["club","Club rival",M.rows("clubs").filter(x=>x.id!==me.id).map(x=>[x.id,x.name])],
      ["type","Type",["Choisie par moi","Régionale","Créée en carrière","Historique"]]],v=>M.edit(s=>{
        const other=M.find("clubs",v.club,s);
        M.guard(other&&other.id!==me.id&&!s.rivals.some(x=>x.seasonId===sn.id&&x.clubId===other.id),"Rival déjà choisi ou invalide.");
        const label=v.type==="Historique"?historical.get([me.code,other.code].sort().join("|")):null;
        M.guard(v.type!=="Historique"||label,"Ce duel ne figure pas dans la liste historique fournie.");
        M.add(s,"rivals",{seasonId:sn.id,clubId:other.id,type:v.type,label});
        M.note(s,`Rivalité narrative · ${other.name} · ${label||v.type}`);
      }),"Ajouter le rival"));
    n.append(block,U.details("Fiches financières : clubs",U.list(M.rows("clubs"),p=>p.name,p=>U.card(p.name,U.p(`Budget général théorique : ${money(general(p))}`)))),
      U.details("Fiches financières : joueurs",U.list(M.rows("players"),p=>M.player(p.id),p=>U.card(M.player(p.id),
        U.p(`Valeur simulée : ${money(M.marketValue(p.level))} · Salaire annuel : ${money(p.salary)}`),
        U.p(p.bonuses?`Primes : match ${money(p.bonuses.match)} · but ${money(p.bonuses.goal)} · passe ${money(p.bonuses.assist)} · saison ${money(p.bonuses.season)}`:"Primes : non renseigné")))));
    n.append(U.details("Historique des transferts",...M.rows("transfers").map(t=>U.p(`${M.date(t.at)} · ${M.player(t.playerId)} · ${M.club(t.fromId)} → ${M.club(t.toId)} · ${t.mode==="paid"?money(t.price):"sans finances"}`))));
  }});
})();
