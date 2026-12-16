"use strict";
(()=>{
  const M=window.ML,U=M.ui;
  const weight={coach:15,room:20,board:15,fans:20,sport:30};
  const cols={coach:"Entraîneur",room:"Vestiaire fictif",board:"Direction fictive",fans:"Supporters fictifs",sport:"Performances sportives"};
  const labels={player:"Joueur du mois",young:"Jeune joueur du mois",manager:"Entraîneur du mois"};
  const key=(m,k)=>`vote:${m}:${k}`;
  M.onVoteMonth=(s,month,ids)=>{
    for(const [kind,label] of Object.entries(labels))M.add(s,"votes",{kind,label,month,ids,ageMax:M.c(s).config.young??21},""+key(month,kind));
  };
  function candidates(v,s=M.state){
    const scores=new Map(),manager=M.manager(s);let pts=0, n=0;
    for(const id of v.ids){
      const r=M.find("matches",id,s),sn=r&&M.find("seasons",r.seasonId,s);if(!sn)continue;
      const home=r.homeId===sn.clubId,g=home?r.hg:r.ag,a=home?r.ag:r.hg;
      pts+=g>a?3:g===a?1:0;n++;
      for(const p of r.sport||[]){
        if(p.clubId!==sn.clubId||v.kind==="young"&&!(p.age!=null&&p.age<=v.ageMax))continue;
        const metrics=[], k=M.key(p.position), rear=/gardien|defenseur|^gk$|^dc$|^dd$|^dg$/.test(k), mid=/milieu|^mc$|^mdf$|^mo$/.test(k);
        if(p.rating!=null)metrics.push([p.rating*10,5]);
        if(p.goals!=null)metrics.push([Math.min(100,p.goals*(rear?95:mid?82:70)),rear?1:2]);
        if(p.assists!=null)metrics.push([Math.min(100,p.assists*(rear?90:mid?80:70)),rear?1:2]);
        if(!metrics.length)continue;
        const c=scores.get(p.id)||{id:p.id,sum:0,n:0,notes:0,goals:0,assists:0,moral:M.find("players",p.id,s)?.gauges?.moral};
        c.sum+=metrics.reduce((a,[x,w])=>a+x*w,0)/metrics.reduce((a,[,w])=>a+w,0);c.n++;c.notes+=p.rating!=null;
        c.goals+=p.goals??0;c.assists+=p.assists??0;scores.set(c.id,c);
      }
    }
    return v.kind==="manager"?(n&&manager?[{id:manager.id,score:pts/(3*n)*100,n,manager:true,eligible:pts>=6}]:[]):[...scores.values()].map(c=>({...c,score:c.sum/c.n}));
  }
  const winner=(all,score)=>{
    const ranked=all.map(c=>[c.id,score(c)]).filter(x=>Number.isFinite(x[1])).sort((a,b)=>b[1]-a[1]);
    return ranked.length&&(!ranked[1]||ranked[0][1]>ranked[1][1]+1e-8)?ranked[0][0]:null;
  };
  const person=(id,s=M.state)=>id===M.manager(s)?.id?[M.manager(s).first,M.manager(s).last].join(" "):M.player(id,s);
  function tally(v,s){
    const all=candidates(v,s).filter(c=>c.eligible!==false);
    const ballots={
      coach:all.some(c=>c.id===v.coachId)?v.coachId:null,
      room:winner(all,c=>c.manager?undefined:c.moral),
      board:winner(all,c=>c.score*Math.min(1,c.n/4)),
      fans:winner(all,c=>c.manager?undefined:c.goals+c.assists)
    };
    if(ballots.fans&&all.every(c=>!c.goals&&!c.assists))ballots.fans=null;
    const total=Object.entries(ballots).reduce((a,[k,x])=>a+(x?weight[k]:0),0);
    const used={sport:weight.sport};
    for(const [k,id] of Object.entries(ballots))used[k]=id?weight[k]*70/total:0;
    const scores=all.map(c=>({id:c.id,sport:c.score,n:c.n,final:c.score/100*used.sport+
      Object.entries(ballots).reduce((a,[k,id])=>a+(id===c.id?used[k]:0),0)}));
    return {ballots,used,scores,winnerId:winner(scores,x=>x.final),at:Date.now()};
  }
  M.register({id:"votes",title:"Votes mensuels",icon:"🏅",order:17,render(n){
    n.append(U.p("Récompenses internes simulées, jamais des titres officiels. Sans données suffisantes ou en cas d’égalité au score final : pas de lauréat.","summary"),
      U.p("Sport 30 %. Les 70 % restants sont répartis au prorata entre collèges présents. Si aucun collège ne vote, le score reste sur 30. Pour le coach : minimum 6 points sur le barème 3/1/0, sans autre entraîneur candidat."),
      U.form([["age","Âge maximum des jeunes pour les prochains mois","number",M.c().config.young??21,true]],v=>M.edit(s=>{M.c(s).config.young=M.num(v.age,12,30)})));
    const rows=[...M.rows("votes")].sort((a,b)=>b.month-a.month||a.label.localeCompare(b.label));
    if(!rows.length)n.append(U.p("Le premier scrutin apparaît après quatre matchs personnels."));
    for(const v of rows){
      const all=candidates(v).filter(c=>c.eligible!==false), body=[];
      if(v.final){
        body.push(U.p(v.final.winnerId?"Lauréat : "+person(v.final.winnerId):"Non attribuée : égalité ou données insuffisantes.","summary"));
        for(const [k,id] of Object.entries(v.final.ballots))body.push(U.p(`${cols[k]} · ${id?person(id):"Abstention"} · ${v.final.used[k].toFixed(1)} % effectifs`));
        if(v.final.ballots.fans)body.push(U.p("Fil fictif · « Notre vote va au joueur dont on a le plus remarqué les actions renseignées. »"));
        for(const t of v.final.scores)body.push(U.p(`${person(t.id)} · sport ${t.sport.toFixed(1)}/100 (${t.n} match(s) documenté(s)) · total pondéré ${t.final.toFixed(1)}`));
      }else{
        body.push(U.p(all.length?`${all.length} candidature(s) documentée(s).`:"Aucune candidature éligible avec les données actuelles."));
        if(v.coachId)body.push(U.p("Votre vote définitif : "+person(v.coachId)));
        else if(all.length)body.push(U.form([["pick","Votre choix",all.map(x=>[x.id,person(x.id)])]],async x=>{
          if(await U.confirm("Ce vote est définitif. Confirmer ?"))await M.edit(s=>{
            const live=M.find("votes",v.id,s);M.guard(!live.final&&!live.coachId,"Vote déjà enregistré ou clôturé.");
            M.guard(candidates(live,s).some(c=>c.id===x.pick&&c.eligible!==false),"Candidat non éligible.");
            M.once("ballot:"+v.id,()=>{live.coachId=x.pick});
          });
        },"Confirmer le vote"));
        body.push(U.button("Clôturer et afficher la cérémonie",async()=>{
          if(await U.confirm("Clôturer ce scrutin ? Un vote non saisi sera compté comme une abstention."))await M.edit(s=>{
            const sv=M.find("votes",v.id,s);
            M.once("ceremony:"+v.id,()=>{
              sv.final=tally(sv,s);
              if(sv.final.winnerId)M.add(s,"awards",{kind:v.kind,label:v.label,month:v.month,winnerId:sv.final.winnerId,voteId:v.id});
              M.note(s,`Cérémonie interne · ${v.label} · mois ${v.month} · ${sv.final.winnerId?person(sv.final.winnerId,s):"non attribuée"}`);
            });
          });
        }));
      }
      n.append(U.details(`Mois ${v.month} · ${v.label}${v.kind==="young"?` (≤ ${v.ageMax} ans)`:""}`,...body));
    }
  }});
})();
