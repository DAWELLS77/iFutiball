"use strict";
(()=>{
  const M=window.ML,U=M.ui;
  const keys=["name","first","position","nation","age","club","status","level"];
  const alias={"nom":"name","prenom":"first","poste":"position","nationalite":"nation","age":"age","club":"club","statut":"status","niveau":"level"};
  const label=["Nom","Prénom","Poste","Nationalité","Âge","Club","Statut sportif","Niveau sur 95"];
  const clubOptions=()=>M.rows("clubs").map(c=>[c.id,c.name]);
  const opts=(fallback=true)=>[["",fallback?"Non renseigné":"— Choisir —"],...clubOptions()];
  const fields=(r={})=>keys.map((k,i)=>[k,label[i],k==="club"?opts():["age","level"].includes(k)?"number":"text",k==="club"?r.clubId:r[k],k==="name"]);
  function clean(v,s){
    const n=String(v.name??"").trim();M.guard(n.length>0&&n.length<=120,"Nom manquant ou trop long.");
    let clubId=v.club||null;
    if(clubId&&!M.find("clubs",clubId,s)){
      const hits=s.clubs.filter(c=>M.key(c.name)===M.key(clubId));M.guard(hits.length===1,"Club inconnu ou ambigu.");clubId=hits[0].id;
    }
    const numbers=(k,a,b)=>String(v[k]??"").trim()?M.num(v[k],a,b):null;
    return {name:n,first:String(v.first??"").trim(),position:String(v.position??"").trim(),nation:String(v.nation??"").trim(),
      age:numbers("age",12,70),clubId,status:String(v.status??"").trim(),level:numbers("level",1,95)};
  }
  const duplicate=(a,b)=>M.key(a.name)===M.key(b.name)&&M.key(a.first)===M.key(b.first);
  function parse(raw,def){
    const chunks=[];let headers=null;
    const lines=M.lines(raw);
    if(lines.some(l=>/^(nom|prénom|prenom)\s*:/i.test(l))){
      let row={};
      for(const l of lines){
        const m=l.match(/^([^:]+):\s*(.*)$/), k=m&&alias[M.key(m[1])];
        if(k==="name"&&row.name){chunks.push({v:row});row={}}
        if(k)row[k]=m[2];else chunks.push({v:{name:l},info:"Format non reconnu : vérifiez cette ligne."});
      }
      if(Object.keys(row).length)chunks.push({v:row});
    }else for(const [i,l] of lines.entries()){
      try{
        const sep=l.includes("\t")?"\t":l.includes(";")?";":l.includes(",")?",":"|";
        const values=M.parse(l,sep), names=values.map(x=>alias[M.key(x)]);
        if(i===0&&names.includes("name")&&names.filter(Boolean).length>=2){headers=names;continue}
        const v={};
        (headers||keys).forEach((k,j)=>{if(k)v[k]=values[j]||""});
        chunks.push({v,info:values.length>(headers||keys).length?"Colonnes supplémentaires ignorées.":values.length===1?"Nom seul : les autres champs restent inconnus.":""});
      }catch(e){chunks.push({v:{},info:e.message})}
    }
    return chunks.map(({v,info})=>({v:{...v,club:v.club||def},info}));
  }
  function render(n){
    n.append(U.details("Ajouter un joueur",U.form(fields(),v=>M.edit(s=>M.add(s,"players",clean(v,s))),"Ajouter")));
    const k="import-joueurs", cached=M.find("drafts",M.id(M.state,k)), preview=U.el("div");
    const persist=d=>M.edit(s=>Object.assign(M.add(s,"drafts",{},k),{data:d}),false);
    function draw(d){
      const seen=[...M.rows("players")];let errors=0,warnings=0,infos=0;
      const boxes=d.rows.map((entry,i)=>{
        let r,msg;
        try{
          r=clean(entry.v,M.state);
          if(seen.some(x=>duplicate(x,r))){warnings++;msg="Avertissement · doublon probable, aucun rapprochement automatique."}
          seen.push(r);
        }catch(e){errors++;msg="Bloquant · "+e.message}
        if(entry.info)infos++;
        const values={...entry.v,clubId:r?.clubId||entry.v.club};
        const f=fields(values);
        if(entry.v.club&&!opts().some(x=>x[0]===values.clubId))f[5]=["club","Club à corriger (nom exact ou liste)","text",entry.v.club];
        return U.details(`Ligne ${i+1} · ${entry.v.name||"à corriger"}${msg?" · "+msg:""}`,
          U.p(entry.info||"Vérifiez les champs."),
          U.form(f,async v=>{const copy=structuredClone(d);copy.rows[i].v=v;await persist(copy);draw(copy)},"Corriger la ligne"),
          U.button("Retirer la ligne",async()=>{
            if(!await U.confirm("Retirer cette ligne du brouillon ?"))return;
            const copy=structuredClone(d);copy.rows.splice(i,1);await persist(copy);draw(copy);
          },"danger"));
      });
      preview.replaceChildren(U.p(`${d.rows.length} ligne(s) · ${errors} bloquante(s) · ${warnings} avertissement(s) · ${infos} information(s)`),...boxes);
      if(d.rows.length&&!errors)preview.append(U.button("Valider l’import",async()=>{
        if(!await U.confirm(`Ajouter ${d.rows.length} joueur(s)${warnings?", y compris les doublons possibles":""} ?`))return;
        await M.edit(s=>{
          for(const row of d.rows)M.add(s,"players",clean(row.v,s));
          s.drafts=s.drafts.filter(x=>x.id!==M.id(s,k));
        });
      },"primary"));
    }
    const input=U.form([["raw","Coller les joueurs : Nom;Prénom;Poste;Nationalité;Âge;Club;Statut;Niveau","textarea",cached?.data.raw,true],
      ["club","Club si la ligne n’en contient pas",opts(),cached?.data.def]],async v=>{
        const d={raw:v.raw,def:v.club,rows:parse(v.raw,v.club)};await persist(d);draw(d);
      },"Analyser et garder le brouillon");
    n.append(U.details("Importer des joueurs",input,preview));
    if(cached?.data.rows)draw(cached.data);
    const unique=k=>[...new Set(M.rows("players").map(x=>x[k]).filter(Boolean))].sort().map(x=>[x,x]);
    n.append(U.list(M.rows("players").filter(x=>!x.archived),r=>`${r.first} ${r.name} ${r.position} ${r.nation} ${M.club(r.clubId)}`,r=>
      U.details(`${M.player(r.id)} · ${M.club(r.clubId)}`,U.p(`${M.text(r.position)} · ${M.text(r.nation)} · Âge : ${M.text(r.age)} · Niveau : ${M.text(r.level)}`),
        U.form(fields(r),v=>M.edit(s=>{
          const p=M.find("players",r.id,s),data=clean(v,s);
          if(data.clubId!==p.clubId){
            M.guard(!s.matches.some(x=>x.sport?.some(y=>y.id===p.id))&&!s.transfers.some(x=>x.playerId===p.id),"Joueur déjà lié à des faits : utilisez le mercato pour un changement de club.");
          }
          Object.assign(p,data);
        })),
        U.actions(U.button(M.playerPanel?"Fiche avancée":"Fiche avancée · En préparation",()=>M.go("advanced")),
          U.button("Retirer de l’effectif",async()=>{
            if(await U.confirm(`Archiver ${M.player(r.id)} ? Ses statistiques et son historique seront conservés.`))
              await M.edit(s=>{M.find("players",r.id,s).archived=true});
          },"danger")),M.playerPanel?.(r)||U.p("")),
      [["Tous les clubs","clubId",clubOptions()],["Tous les postes","position",unique("position")],["Toutes les nationalités","nation",unique("nation")]]));
    const archived=M.rows("players").filter(x=>x.archived);
    if(archived.length)n.append(U.details("Joueurs archivés",...archived.map(x=>U.button("Réactiver "+M.player(x.id),()=>M.edit(s=>{M.find("players",x.id,s).archived=false})))));
  }
  M.register({id:"players",title:"Effectif",icon:"👥",order:11,render});
})();
