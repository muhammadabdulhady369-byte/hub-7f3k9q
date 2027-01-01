const CACHE='infinity-hub-v24';
const ASSETS=['./','./index.html','./manifest.webmanifest','./icon.svg','./exams-data.js','./exams-lib.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET') return;
  if(new URL(req.url).origin!==location.origin) return;
  /* صفحات التطبيق: نجيبها من النت الأول عشان أي تعديل يوصل على طول، ولو مفيش نت نفتح النسخة المحفوظة */
  /* ملفات الامتحانات (PDF): تتخزن زي أي أصل عشان تفتح أوفلاين بعد أول فتحة */
  const isPdf=/\.pdf$/i.test(new URL(req.url).pathname);
  if(!isPdf && (req.mode==='navigate' || (req.headers.get('accept')||'').includes('text/html'))){
    e.respondWith(fetch(req).then(r=>{
      if(r&&r.ok){ const cp=r.clone(); caches.open(CACHE).then(c=>c.put(req,cp)); }
      return r;
    }).catch(()=>caches.match(req,{ignoreSearch:true}).then(hit=>hit||caches.match('./index.html'))));
    return;
  }
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(hit=>{
    if(hit){ fetch(req).then(r=>{if(r&&r.ok)caches.open(CACHE).then(c=>c.put(req,r.clone()));}).catch(()=>{}); return hit; }
    return fetch(req).then(r=>{if(r&&r.ok){const cp=r.clone();caches.open(CACHE).then(c=>c.put(req,cp));}return r;}).catch(()=>caches.match('./index.html'));
  }));
});
