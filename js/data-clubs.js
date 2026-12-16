"use strict";
(()=>{
  const M=window.ML;
  const groups=[
    `Real Madrid;97|FC Barcelona;97|Atletico Madrid;93|Athletic Bilbao;87|Valencia CF;87|Sevilla FC;88|Real Betis;86|Villarreal CF;86|Real Sociedad;85|Celta Vigo;79|RCD Espanyol;78|Deportivo Alaves;76|CA Osasuna;79|Getafe CF;77|Rayo Vallecano;76|Levante UD;76|Elche CF;75|Racing Santander;80|Deportivo La Coruna;83|Malaga CF;82`,
    `RCD Mallorca;82|Girona FC;82|Real Oviedo;79|UD Almeria;78|UD Las Palmas;79|CD Castellon;70|Burgos CF;65|SD Eibar;76|Cordoba CF;68|Sporting Gijon;80|AD Ceuta;55|Albacete Balompie;68|FC Andorra;61|Granada CF;79|Real Sociedad B;57|CD Leganes;76|Real Valladolid;83|Cadiz CF;78|CD Tenerife;76|CD Eldense;58|Celta Fortuna;58|CE Sabadell;67`
  ];
  M.catalog=groups.flatMap((raw,i)=>raw.split("|").map((x,j)=>{
    const [name,reputation]=x.split(";");return {name,reputation:+reputation,division:i?"2div":"1div",code:`es-${i+1}-${j+1}`};
  }));
  M.seed=s=>{
    const league=M.add(s,"championships",{name:"ESPAGNE",win:3,draw:1,loss:0},"espagne");
    for(const [i,code,name] of [[0,"1div","LaLiga"],[1,"2div","LaLiga 2"]]){
      const div=M.add(s,"divisions",{name,code,order:i+1,championshipId:league.id},code);
      for(const c of M.catalog.filter(x=>x.division===code))M.add(s,"clubs",{name:c.name,reputation:c.reputation,code:c.code,divisionId:div.id},c.code);
    }
  };
})();
