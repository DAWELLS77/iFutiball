"use strict";
(()=>{
  const M=window.ML,U=M.ui;
  const name=v=>{const n=v.trim();M.guard(n.length&&n.length<=100,"Nom requis (100 caractères maximum).");return n};
  function clubName(s,v,except){
    const n=name(v);M.guard(!s.clubs.some(c=>c.id!==except&&M.key(c.name)===M.key(n)),"Un club porte déjà ce nom.");return n;
  }
  function render(n){
    n.append(U.p("Catalogue de carrière. Le prestige ne détermine jamais un résultat."));
    if(!M.rows("championships").length)n.append(U.button("Installer le catalogue Espagne",()=>M.edit(M.seed)));
    n.append(U.details("Nouveau championnat",U.form([["name","Nom","text","",true]],v=>M.edit(s=>{
      const title=name(v.name);M.guard(!s.championships.some(r=>M.key(r.name)===M.key(title)),"Ce championnat existe déjà.");
      M.add(s,"championships",{name:title,win:3,draw:1,loss:0});
    }))));
    for(const ch of M.rows("championships")){
      const divs=M.rows("divisions").filter(d=>d.championshipId===ch.id).sort((a,b)=>a.order-b.order);
      const block=U.details(ch.name+(ch.archived?" · archivé":""),
        U.form([["name","Nom","text",ch.name,true],...["win","draw","loss"].map((k,i)=>[k,["Victoire","Nul","Défaite"][i],"number",ch[k],true])],
          v=>M.edit(s=>{
            const r=M.find("championships",ch.id,s), title=name(v.name);
            M.guard(!s.championships.some(x=>x.id!==r.id&&M.key(x.name)===M.key(title)),"Nom déjà utilisé.");
            Object.assign(r,{name:title,win:M.num(v.win,0,20),draw:M.num(v.draw,0,20),loss:M.num(v.loss,0,20)});
          })),
        U.button(ch.archived?"Réactiver":"Archiver",async()=>{
          if(ch.archived||await U.confirm("Archiver "+ch.name+" sans supprimer son historique ?"))await M.edit(s=>{
            M.guard(ch.archived||!s.seasons.some(x=>x.id===M.c(s).seasonId&&M.find("divisions",x.divisionId,s)?.championshipId===ch.id),"Ce championnat est utilisé par la saison en cours.");
            M.find("championships",ch.id,s).archived=!ch.archived;
          });
        }),
        U.form([["name","Nouvelle division","text","",true]],v=>M.edit(s=>{
          const label=name(v.name);M.guard(!divs.some(x=>M.key(x.name)===M.key(label)),"Division déjà présente.");
          M.add(s,"divisions",{name:label,code:"d-"+M.uid().slice(0,8),order:Math.max(0,...divs.map(d=>d.order))+1,championshipId:ch.id});
        }),"Ajouter une division"));
      for(const d of divs)block.append(U.form([["name","Division · "+d.code,"text",d.name,true],["order","Ordre d’affichage","number",d.order,true]],v=>M.edit(s=>{
        Object.assign(M.find("divisions",d.id,s),{name:name(v.name),order:M.num(v.order,1,999)});
      })));
      n.append(block);
    }
    const divisions=M.rows("divisions").map(d=>[d.id,`${d.name} · ${d.code}`]);
    if(!divisions.length)return;
    const fields=r=>[["name","Nom","text",r?.name,true],["divisionId","Division",divisions,r?.divisionId],["rp","Prestige sur 100","number",r?.reputation,true]];
    const save=(v,id)=>M.edit(s=>{
      const data={name:clubName(s,v.name,id),divisionId:v.divisionId,reputation:M.num(v.rp,0,100)};
      M.guard(M.find("divisions",v.divisionId,s),"Division inconnue.");
      id?Object.assign(M.find("clubs",id,s),data):M.add(s,"clubs",data);
    });
    const exportLine=v=>`"${String(v).replace(/"/g,'""')}"`;
    n.append(U.details("Ajouter un club",U.form(fields(),v=>save(v),"Ajouter")),
      U.button("Exporter le catalogue",()=>M.download("clubs.txt",M.rows("clubs").map(c=>[exportLine(c.name),M.find("divisions",c.divisionId)?.code,c.reputation].join(";")).join("\n"),"text/plain")));
    const preview=U.el("div");
    n.append(U.details("Importer des clubs",U.form([["raw","Une ligne par club : Nom;Division;Réputation","textarea","",true]],v=>{
      const rows=[],errors=[],seen=new Set(M.rows("clubs").map(c=>M.key(c.name)));
      for(const [i,line] of M.lines(v.raw).entries())try{
        const parts=M.parse(line,";"),[n,d,r]=parts;
        if(i===0&&M.key(n)==="nom"&&M.key(d)==="division")continue;
        M.guard(parts.length===3,"Trois colonnes requises.");
        const matches=M.rows("divisions").filter(x=>[M.key(x.name),M.key(x.code)].includes(M.key(d)));
        M.guard(matches.length===1,"Division inconnue ou ambiguë.");
        const title=name(n),rp=M.num(r,0,100);
        M.guard(!seen.has(M.key(title)),"Doublon : aucun écrasement.");seen.add(M.key(title));
        rows.push({name:title,divisionId:matches[0].id,reputation:rp});
      }catch(e){errors.push(`Ligne ${i+1} : ${e.message}`)}
      preview.replaceChildren(U.p(`${rows.length} ajout(s), ${errors.length} anomalie(s).`),...errors.map(e=>U.p(e,"bad")),
        ...rows.map(r=>U.p(`${r.name} · ${M.find("divisions",r.divisionId)?.name} · ${r.reputation}`)));
      if(rows.length&&!errors.length)preview.append(U.button("Confirmer l’import",async()=>{
        if(await U.confirm(`Ajouter ${rows.length} club(s) ?`))await M.edit(s=>{
          for(const r of rows){clubName(s,r.name);M.add(s,"clubs",r)}
        });
      },"primary"));
    },"Analyser"),preview));
    n.append(U.list(M.rows("clubs"),r=>r.name,r=>U.details(r.name+" · "+r.reputation,U.form(fields(r),v=>save(v,r.id))),
      [["Toutes les divisions","divisionId",divisions]]));
  }
  M.register({id:"championships",title:"Championnats et clubs",icon:"🏟",order:9,render});
})();
