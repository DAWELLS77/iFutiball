"use strict";
const CACHE_VERSION = "1.0.0";
const PREFIX = "ifutiball:" + self.registration.scope + ":";
const KEY = PREFIX + CACHE_VERSION;
const ESSENTIAL = ["index.html","css/style.css","manifest.json","js/db.js","js/core.js","js/data-clubs.js","js/app.js"];
const OPTIONAL = ["icon-192.png","icon-512.png", ...["championnats","manager","joueurs","sport","mois","direction","presse","joueurs-avances","votes","mercato","carriere","finances"].map(x=>"js/mod-"+x+".js")];
const url = path => new URL(path,self.registration.scope).href;
self.addEventListener("install",event=>event.waitUntil((async()=>{
  const cache=await caches.open(KEY);
  await Promise.all(ESSENTIAL.map(async path=>{
    const res=await fetch(url(path),{cache:"reload"});
    if(!res.ok) throw Error("Fichier indispensable absent : "+path);
    await cache.put(url(path),res);
  }));
  await Promise.allSettled(OPTIONAL.map(async path=>{
    const res=await fetch(url(path),{cache:"reload"});
    if(res.ok && !res.headers.get("content-type")?.includes("text/html")) await cache.put(url(path),res);
  }));
  await self.skipWaiting();
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==KEY).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const r=event.request;
  if(r.method!=="GET" || !r.url.startsWith(self.registration.scope)) return;
  const path=new URL(r.url).pathname.slice(new URL(self.registration.scope).pathname.length);
  if(r.mode==="navigate"&&!["","index.html"].includes(path))return;
  if(r.mode!=="navigate"&&![...ESSENTIAL,...OPTIONAL].includes(path))return;
  event.respondWith((async()=>{
    const cache=await caches.open(KEY), key=r.mode==="navigate"?url("index.html"):url(path);
    return (await cache.match(key)) || fetch(r);
  })());
});
