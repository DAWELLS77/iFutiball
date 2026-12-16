"use strict";
(()=>{
  const M=window.ML,U=M.ui;
  const paths=[
    ["A","Ancien joueur de Football Manager","Les carnets de simulation ont précédé les premiers bancs. Profil analytique, expérience humaine à construire.",38,[76,44,48,67,52,48]],
    ["B","Ancien footballeur professionnel","Le vestiaire est familier. La lecture tactique reste à affiner.",53,[57,74,72,50,54,65]],
    ["C","Ancienne légende du football","Une longue carrière ouvre des portes, mais la lumière augmente la pression. La formation des jeunes reste un chantier.",73,[61,82,64,43,77,40]],
    ["D","Ancien membre du staff technique","Des années à préparer les séances et développer les jeunes. Le rôle de porte-parole est nouveau.",45,[71,52,63,82,42,69]]
  ];
  const profile=["tactics","lead","room","dev","comm","pressure"];
  const types=["Meneur de jeu","Buteur","Ailier rapide","Milieu récupérateur","Défenseur physique","Défenseur technique","Gardien complet","Polyvalent"];
  const draftId="installation~nouvelle-carriere";
  let step=0,data={},loaded=false,loading=false;
  async function save(v,next){
    const d={...data,...v};await M.db.put("drafts",{id:draftId,careerId:"installation",step:next,data:d});
    data=d;step=next;M.render();
  }
  async function photo(f){
    if(!f?.size)return data.photo||"";
    M.guard(["image/png","image/jpeg","image/webp"].includes(f.type)&&f.size<=8e6,"Photo : JPEG, PNG ou WebP, 8 Mo maximum.");
    let b;try{b=await createImageBitmap(f)}catch{throw Error("Cette photo est illisible.")}
    try{
      const c=U.el("canvas"),s=Math.min(1,256/Math.max(b.width,b.height));
      c.width=Math.max(1,Math.round(b.width*s));c.height=Math.max(1,Math.round(b.height*s));
      c.getContext("2d").drawImage(b,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.8);
    }finally{b.close()}
  }
  M.beginSeason=(s,clubId,label)=>{
    const club=M.find("clubs",clubId,s),div=M.find("divisions",club?.divisionId,s);
    M.guard(div&&!M.find("championships",div.championshipId,s)?.archived,"Club ou championnat indisponible.");
    const previous=M.season(s);
    if(previous)previous.endedAt=Date.now();
    const season=M.add(s,"seasons",{name:label,clubId,divisionId:div.id,startedAt:Date.now(),teamIds:s.clubs.filter(c=>c.divisionId===div.id).map(c=>c.id)});
    M.c(s).seasonId=season.id;return season;
  };
  function render(n){
    if(!loaded){
      n.append(U.p("Lecture du brouillon…"));
      if(!loading){
        loading=true;M.db.get("drafts",draftId).then(r=>{
          data=r?.data||{};step=r?.step||0;loaded=true;if(n.isConnected&&n.querySelector("h1")?.textContent==="Nouvelle carrière")M.render();
        }).catch(e=>n.append(U.p("Brouillon inaccessible : "+e.message,"bad"))).finally(()=>loading=false);
      }return;
    }
    const p=paths.find(x=>x[0]===data.path)||paths[0], club=M.catalog.find(x=>x.code===data.club);
    n.append(U.p(`Étape ${step+1} sur 6`,"summary"));
    const text=(k,t,r=false)=>[k,t,"text",data[k],r];
    const back=()=>step>0?n.append(U.button("Retour",()=>save({},step-1))):null;
    const next=(f,fn=v=>v)=>n.append(U.form(f,async v=>save(await fn(v),step+1),"Continuer"));
    if(step===0)next([text("name","Nom de la carrière",true),text("first","Prénom",true),text("last","Nom",true),text("nation","Nationalité",true),
      ["age","Âge (18 à 85 ans)","number",data.age,true],["file","Photo facultative","file"]],async v=>{
      for(const k of ["name","first","last","nation"]){v[k]=v[k].trim();M.guard(v[k]&&v[k].length<=90,"Renseignez les noms (90 caractères maximum).")}
      return {...v,file:undefined,age:M.num(v.age,18,85),photo:await photo(v.file)};
    });
    if(step===1){
      for(const x of paths)n.append(U.card(`${x[1]} · réputation ${x[3]}`,U.p(x[2]),U.p(x[4].map((v,i)=>M.gaugeNames[profile[i]]+" "+v).join(" · "))));
      next([["path","Parcours",paths.map(x=>[x[0],x[1]]),p[0]]]);
    }
    if(step===2)next([text("formation","Formation"),text("philosophy","Philosophie"),text("style","Style tactique"),
      text("favorite","Joueur préféré"),text("captain","Capitaine préféré"),["type","Profil de joueur préféré",["",...types],data.type]]);
    if(step===3){
      const category=c=>c.reputation<=p[3]+20?"Accessible":c.reputation<=p[3]+35?"Ambitieux":"Prestigieux";
      n.append(U.p("Les catégories dépendent du prestige et du parcours, pas de la force sportive. Toutes restent sélectionnables."));
      next([["club","Club en Espagne",M.catalog.map(c=>[c.code,`${category(c)} · ${c.name} · ${c.division} · prestige ${c.reputation}`]),data.club]]);
    }
    if(step===4){
      n.append(U.card("Fiche du club",U.p(`${club?.name} · ${club?.division} · Prestige fourni : ${club?.reputation}/100`),
        U.p("Simulation : confiance direction 55, supporters 50, cohésion 55, identité 50. Les compétences viennent du parcours.")));
      next([["agree","Je confirme les objectifs initiaux simulés (4 direction, 4 supporters, 2 médias)","checkbox",data.agree,true]]);
    }
    if(step===5){
      n.append(U.card(data.name,U.p(`${data.first} ${data.last} · ${data.age} ans · ${data.nation}`),U.p(`${p[1]} · ${club?.name}`)),
        U.button("Créer la carrière",async()=>{
          M.guard(club&&data.agree,"Vérifiez le club et confirmez les objectifs.");
          await M.create(data.name,s=>{
            const selected=s.clubs.find(c=>c.code===data.club),season=M.beginSeason(s,selected.id,"Saison 1");
            const {file,agree,club:oldClub,name,...bio}=data;
            const r=M.add(s,"managers",{...bio,pathName:p[1],gauges:{}});
            const initial={rep:p[3],board:55,fans:50,media:50,cohesion:55,identity:50,quality:Math.round((p[4][1]+p[4][2])/2),market:p[3]};
            profile.forEach((k,i)=>initial[k]=p[4][i]);
            for(const [k,v] of Object.entries(initial))M.setGauge(r,k,v,"Nomination : règles de départ");
            M.objectives?.(s,season);M.financeSeed?.(s,season);
            M.note(s,`Communiqué fictif : ${selected.name} nomme ${data.first} ${data.last}. Le collectif fictif La Tribune du Virage attend les premiers matchs.`);
          });
          step=0;data={};
          try{await M.db.del("drafts",draftId)}catch{U.toast("Carrière créée. L’ancien brouillon n’a pas pu être effacé.")}
        },"primary"));
    }
    back();
  }
  M.register({id:"new",title:"Nouvelle carrière",icon:"📝",order:10,render});
})();
