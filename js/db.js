"use strict";
window.ML=window.ML||{};
(()=>{
  const M=window.ML, stores=["careers","managers","championships","divisions","clubs","players","myFixtures","matches","seasons","objectives","gaugeLog","events","press","injuries","awards","votes","mercato","transfers","finance","rivals","history","drafts"];
  const schema=1; let pending;
  function open(){
    if(pending)return pending;
    pending=new Promise((ok,no)=>{
      if(!window.indexedDB){no(Error("IndexedDB indisponible."));return}
      const r=indexedDB.open("ifutiball",schema);
      r.onupgradeneeded=()=>{
        const d=r.result;
        for(const name of stores){
          const s=d.objectStoreNames.contains(name)?r.transaction.objectStore(name):d.createObjectStore(name,{keyPath:"id"});
          if(!s.indexNames.contains("careerId"))s.createIndex("careerId","careerId");
        }
      };
      r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();pending=null};ok(r.result)};
      r.onerror=()=>no(r.error);
      r.onblocked=()=>no(Error("Fermez les autres onglets de l’application."));
    }).catch(e=>{pending=null;throw e});
    return pending;
  }
  const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const read=async(s,fn)=>fn((await open()).transaction(s).objectStore(s));
  function valid(s,row){
    if(!stores.includes(s)||!row||typeof row.id!=="string"||!row.id||typeof row.careerId!=="string"||!row.careerId)throw Error("Enregistrement invalide.");
    if(s==="careers"?row.id!==row.careerId:!row.id.startsWith(row.careerId+"~"))throw Error("Identifiant hors carrière.");
  }
  async function transaction(ops,checks=[]){
    if(!ops.length)return;
    ops.forEach(o=>{if(o.row)valid(o.store,o.row)});
    const names=[...new Set([...ops.map(o=>o.store),...(checks.length?["careers"]:[])])];
    const db=await open();
    return new Promise((ok,no)=>{
      const tx=db.transaction(names,"readwrite");let cause, left=checks.length;
      tx.oncomplete=ok;tx.onabort=()=>no(cause||tx.error||Error("Transaction annulée."));tx.onerror=()=>{};
      const fail=e=>{cause=e;tx.abort()};
      const run=()=>{try{for(const o of ops){const s=tx.objectStore(o.store);o.row?s.put(o.row):s.delete(o.id)}}catch(e){fail(e)}};
      if(!left){run();return}
      for(const c of checks){
        const r=tx.objectStore("careers").get(c.id);
        r.onsuccess=()=>{
          if(c.rev===null?!!r.result:!r.result||r.result.rev!==c.rev){fail(Error("Cette carrière a changé dans un autre onglet. Rechargez avant de continuer."));return}
          if(!--left)run();
        };
      }
    });
  }
  async function snapshot(careerId){
    const db=await open(), tx=db.transaction(stores), out={};
    await Promise.all(stores.map(async s=>{
      const store=tx.objectStore(s);
      out[s]=await req(careerId===undefined?store.getAll():store.index("careerId").getAll(careerId));
    }));
    return out;
  }
  M.db={stores,schema,valid,transaction,snapshot,
    put:(store,row)=>transaction([{store,row}]),
    get:(s,id)=>read(s,o=>req(o.get(id))),
    getAll:(s,c)=>read(s,o=>req(c===undefined?o.getAll():o.index("careerId").getAll(c))),
    del:(store,id)=>transaction([{store,id}])
  };
})();
