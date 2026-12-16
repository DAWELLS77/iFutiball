"use strict";
(()=>{
  const M=window.ML,U=M.ui;
  const current=(t,s=M.state)=>M.rows(t,s).filter(x=>x.seasonId===M.season(s)?.id);
  const rounds=(a,b)=>a.order-b.order;
  M.mine=(s=M.state)=>current("matches",s).filter(x=>x.fixtureId).sort((a,b)=>a.playedSeq-b.playedSeq);
  function fixtures(n){
    n.append(U.p("Votre club seulement. Ajoutez les matchs dans l’ordre où ils apparaissent dans eFootball."));
    const preview=U.el("div"), season=M.season();
    n.append(U.form([["raw","Une ligne par match, par exemple : 1 — Real Madrid vs FC Barcelona — domicile","textarea","",true],
      ["sep","Séparateur personnalisé facultatif entre les deux clubs","text"]],v=>{
      const rows=[],errors=[],clubs=season.teamIds.filter(id=>id!==season.clubId).map(id=>M.find("clubs",id)).filter(Boolean);
      const seen=new Set(current("myFixtures").map(x=>x.round));
      for(const [i,line] of M.lines(v.raw).entries())try{
        const parts=M.key(line).match(/^(?:j(?:ournee)?\s*)?(\d+)\s*[-–—:;|]\s*(.+?)\s*[-–—:;|]\s*(domicile|exterieur|d|e)$/);
        M.guard(parts,"Format : journée — adversaire ou Club vs Adversaire — domicile/extérieur.");
        const round=M.num(parts[1],1,9999), home=["d","domicile"].includes(parts[3]);
        const mine=M.key(M.club(season.clubId)), seps=[" - "," – "," — "," vs "," contre ",...(v.sep.trim()?[M.key(v.sep),` ${M.key(v.sep)} `]:[])];
        const hits=clubs.filter(c=>{
          const opp=M.key(c.name);
          return parts[2]===opp||seps.some(x=>parts[2]===mine+x+opp||parts[2]===opp+x+mine);
        });
        M.guard(hits.length===1,"Adversaire inconnu ou ambigu dans la division.");
        M.guard(!seen.has(round),"Journée déjà présente.");seen.add(round);
        rows.push({round,oppId:hits[0].id,home});
      }catch(e){errors.push(`Ligne ${i+1} : ${e.message}`)}
      preview.replaceChildren(U.p(`${rows.length} match(s) · ${errors.length} anomalie(s)`),...errors.map(x=>U.p(x,"bad")),
        ...rows.map(x=>U.p(`J${x.round} · ${M.club(x.oppId)} · ${x.home?"Domicile":"Extérieur"}`)));
      if(rows.length&&!errors.length)preview.append(U.button("Confirmer le calendrier",async()=>{
        if(await U.confirm(`Ajouter ${rows.length} match(s) personnels ?`))await M.edit(s=>{
          const ex=current("myFixtures",s);let order=Math.max(0,...ex.map(x=>x.order));
          for(const r of rows){
            M.guard(!ex.some(x=>x.round===r.round),"La journée existe déjà.");
            M.add(s,"myFixtures",{...r,seasonId:season.id,order:++order});
          }
        });
      },"primary"));
    },"Analyser"),preview);
    for(const f of current("myFixtures").sort(rounds)){
      const match=current("matches").find(x=>x.fixtureId===f.id);
      n.append(U.details(`J${f.round} · ${M.club(f.oppId)} · ${f.home?"Domicile":"Extérieur"} · ${match?`${match.hg}–${match.ag}`:"Non joué / non saisi"}`,
        editor(f,match),...(!match?[U.button("Retirer ce match non joué",async()=>{
          if(await U.confirm("Retirer cette rencontre du calendrier ?"))await M.edit(s=>{s.myFixtures=s.myFixtures.filter(x=>x.id!==f.id)});
        },"danger")]:[])));
    }
  }
  function editor(f,r,season=M.season()){
    const opts=season.teamIds.map(id=>[id,M.club(id)]), me=season.clubId;
    const idHome=f?(f.home?me:f.oppId):r?.homeId, idAway=f?(f.home?f.oppId:me):r?.awayId;
    const a=[...(f?[]:[["home","Domicile",opts,idHome],["away","Extérieur",opts,idAway]]),
      ["hg","Buts domicile","number",r?.hg,true],["ag","Buts extérieur","number",r?.ag,true],
      ["raw","Faits joueurs : Identifiant;Buts;Passes;Note sur 10 (cases inconnues vides)","textarea",
        r?.sport?.map(x=>[x.id,x.goals??"",x.assists??"",x.rating??""].join(";")).join("\n")],
      ["stats","Autres statistiques connues (texte libre)","textarea",r?.stats]];
    const eligible=M.rows("players").filter(p=>[idHome,idAway].includes(p.clubId)||r?.sport?.some(x=>x.id===p.id)||(!idHome&&!p.archived));
    const fnode=U.form(a,async v=>{
      const hg=M.num(v.hg,0,99),ag=M.num(v.ag,0,99), homeId=idHome&&f?idHome:v.home, awayId=idAway&&f?idAway:v.away;
      M.guard(homeId!==awayId,"Les équipes doivent être différentes.");
      M.guard(f||![homeId,awayId].includes(me),"Pour votre club, passez par son calendrier personnel.");
      const sport=[], seen=new Set(), totals={};
      for(const l of M.lines(v.raw)){
        const [id,g,a,q]=M.parse(l,";"),p=M.find("players",id), old=r?.sport?.find(x=>x.id===id);
        const clubId=old?.clubId||p?.clubId;
        M.guard(p&&[homeId,awayId].includes(clubId)&&!seen.has(id),"Identifiant joueur inconnu, répété ou hors de ce match.");
        const number=(x,max,int=true)=>x?M.num(x,0,max,int):null;
        const goals=number(g,99),assists=number(a,99),rating=q?M.num(q,1,10,false):null;
        M.guard([goals,assists,rating].some(x=>x!==null),"Une ligne joueur doit contenir au moins un fait.");
        seen.add(id);const side=totals[clubId]||(totals[clubId]=[0,0]);
        side[0]+=goals??0;side[1]+=assists??0;
        M.guard(Math.max(...side)<=(clubId===homeId?hg:ag),"Buteurs ou passeurs incompatibles avec le score.");
        sport.push({id,clubId,position:old?.position??p.position,age:old?.age??p.age,goals,assists,rating});
      }
      if(r&&!await U.confirm("Corriger ce résultat ? Le classement sera recalculé. Les votes déjà attribués restent archivés."))return;
      await M.edit(s=>{
        const other=s.matches.filter(x=>x.seasonId===season.id&&x.id!==r?.id);
        M.guard(!other.some(x=>f?x.fixtureId===f.id:!x.fixtureId&&x.homeId===homeId&&x.awayId===awayId),"Cette rencontre est déjà saisie. Corrigez la ligne existante.");
        const record={seasonId:season.id,fixtureId:f?.id||null,homeId,awayId,hg,ag,sport,stats:v.stats.trim()};
        if(r){Object.assign(M.find("matches",r.id,s),record);M.note(s,`Score corrigé : ${M.club(homeId,s)} ${hg}–${ag} ${M.club(awayId,s)}`)}
        else{
          const m=M.add(s,"matches",{...record,at:Date.now(),playedSeq:f?Math.max(0,...other.filter(x=>x.fixtureId).map(x=>x.playedSeq))+1:null},f?"match:"+f.id.split("~")[1]:undefined);
          if(f){M.resultEffect?.(s,m);M.onMatch?.(s,m)}
        }
      });
    },r?"Corriger le résultat":"Enregistrer le résultat");
    return U.card("Saisie du score",fnode,U.details("Identifiants des joueurs à copier",...eligible.map(p=>U.p(`${M.player(p.id)} — ${p.id}`))));
  }
  function results(n){
    const sn=M.season();
    n.append(U.p("Seuls les scores saisis comptent. Les autres résultats ne créent aucun calendrier."),
      U.details("Ajouter un résultat indépendant",editor(null,null)));
    for(const r of [...M.rows("matches")].sort((a,b)=>b.at-a.at)){
      const season=M.find("seasons",r.seasonId),f=M.find("myFixtures",r.fixtureId);
      n.append(U.details(`${season?.name||"Période archivée"} · ${M.club(r.homeId)} ${r.hg}–${r.ag} ${M.club(r.awayId)}`,
        U.p(r.stats||"Autres statistiques : non renseigné"),editor(f,r,season)));
    }
  }
  M.standings=(s=M.state)=>{
    const season=M.season(s);if(!season)return [];
    const division=M.find("divisions",season.divisionId,s), le=M.find("championships",division?.championshipId,s);
    const points=outcome=>({W:le?.win??3,D:le?.draw??1,L:le?.loss??0})[outcome];
    const rows=season.teamIds.map(id=>({id,p:0,w:0,d:0,l:0,gf:0,ga:0,gd:0,pts:0}));
    const by=new Map(rows.map(x=>[x.id,x])), played=current("matches",s).filter(r=>by.has(r.homeId)&&by.has(r.awayId));
    for(const m of played){
      for(const [id,g,a] of [[m.homeId,m.hg,m.ag],[m.awayId,m.ag,m.hg]]){
        const x=by.get(id),k=g>a?"W":g===a?"D":"L";
        x.p++;x[k.toLowerCase()]++;x.gf+=g;x.ga+=a;x.gd+=g-a;x.pts+=points(k);
      }
    }
    const compare=(a,b)=>Number(b.p>0)-Number(a.p>0)||b.pts-a.pts||b.gd-a.gd||b.gf-a.gf;
    rows.sort(compare);
    for(let i=0;i<rows.length;){
      let j=i+1;while(j<rows.length&&!compare(rows[i],rows[j]))j++;
      const group=rows.slice(i,j), h=new Map(group.map(x=>[x.id,0]));
      for(const m of played)if(h.has(m.homeId)&&h.has(m.awayId)){
        const k=m.hg>m.ag?"W":m.hg===m.ag?"D":"L";
        h.set(m.homeId,h.get(m.homeId)+points(k));h.set(m.awayId,h.get(m.awayId)+points(k==="W"?"L":k==="L"?"W":"D"));
      }
      group.sort((a,b)=>h.get(b.id)-h.get(a.id));
      group.forEach((x,k)=>{x.rank=k&&h.get(x.id)===h.get(group[k-1].id)?group[k-1].rank:i+k+1;
        x.tie=x.p>0&&group.some(y=>y!==x&&h.get(y.id)===h.get(x.id));rows[i+k]=x});
      i=j;
    }
    return rows;
  };
  function table(n){
    n.append(U.p("Classement provisoire / partiel. Clubs sans match : non classés. Départage direct limité aux matchs saisis.","summary"));
    const box=U.el("div",null,"scroll"),t=U.el("table"),head=U.el("thead"),body=U.el("tbody");
    const row=(vals,tag)=>{const tr=U.el("tr");tr.append(...vals.map(v=>U.el(tag,v)));return tr};
    head.append(row(["Club","P","W","D","L","GLS","GD","PTS"],"th"));
    for(const x of M.standings())body.append(row([`${x.p?x.rank+" · ":""}${M.club(x.id)}${x.tie?" · départage incomplet":""}`,
      ...(x.p?[x.p,x.w,x.d,x.l,`${x.gf}:${x.ga}`,x.gd,x.pts]:["—","—","—","—","—","—","—"])],"td"));
    t.append(head,body);box.append(t);n.append(box);
  }
  function scorers(n){
    n.append(U.p("Données partielles : seules les contributions explicitement renseignées sont affichées.","summary"));
    const map=new Map();
    for(const m of current("matches"))for(const x of m.sport||[]){
      const r=map.get(x.id)||{id:x.id,g:null,a:null};
      if(x.goals!=null)r.g=(r.g??0)+x.goals;if(x.assists!=null)r.a=(r.a??0)+x.assists;map.set(r.id,r);
    }
    for(const [k,title] of [["g","Buteurs"],["a","Passeurs"]]){
      const rows=[...map.values()].filter(x=>x[k]!=null).sort((a,b)=>b[k]-a[k]);
      n.append(U.card(title,...(rows.length?rows.map(x=>U.p(`${M.player(x.id)} · ${x[k]}`)):[U.p(M.unknown)])));
    }
  }
  for(const [id,title,render] of [["calendar","Calendrier",fixtures],["results","Résultats",results],["table","Classement",table],["scorers","Buteurs et passeurs",scorers]])
    M.register({id,title,icon:"⚽",order:12,render});
})();
