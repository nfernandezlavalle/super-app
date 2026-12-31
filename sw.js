// Funciona sin internet, recibe archivos compartidos y revisa sugerencias en segundo plano (Android).
importScripts('model.js');
const V = 'qf-5', FILES = ['./', 'index.html', 'app.js', 'ajustes.js', 'local.js', 'model.js', 'dictado.js', 'reglas.js', 'nube.js', 'vendor/firebase.js', 'catalogo.js', 'manifest.webmanifest', 'vendor/pdf.min.js', 'vendor/pdf.worker.min.js', 'vendor/quicksand-latin-500-normal.woff2', 'vendor/quicksand-latin-700-normal.woff2', 'vendor/asap-latin-600-normal.woff2', 'icons/icono-192.png', 'icons/apple.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('qf-') && k !== V) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (u.origin !== location.origin) return;
  if (e.request.method === 'POST' && u.pathname.endsWith('/compartir')) return e.respondWith((async () => { try { const f = await e.request.formData(), c = await caches.open('compartido'); let n = 0; for (const x of f.getAll('archivos')) if (x instanceof File) await c.put(new Request('c/' + n++ + '/' + encodeURIComponent(x.name)), new Response(x, { headers: { 'content-type': x.type } })); } catch { } return Response.redirect('./?compartido=1', 303); })());
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => { // red primero para actualizarse; copia local si no hay internet o tarda
    const c = await caches.open(V), hit = () => c.match(e.request, { ignoreSearch: true }), net = fetch(e.request).then(r => { if (r.ok) c.put(u.pathname, r.clone()); return r; });
    const old = await hit(); if (!old) return net; net.catch(() => { }); return Promise.race([net.catch(() => old), new Promise(r => setTimeout(() => r(old), 2500))]);
  })());
});
const all = () => new Promise((ok, no) => { const r = indexedDB.open('quefalta', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs'); r.onerror = () => no(r.error); r.onsuccess = () => { const db = r.result, t = db.transaction('docs'), s = t.objectStore('docs'), k = s.getAllKeys(), v = s.getAll(); t.oncomplete = () => ok({ db, docs: k.result.map((x, i) => [x, v.result[i]]) }); t.onerror = () => no(t.error); }; });
async function revisar() {
  const { db, docs } = await all(), of = c => docs.filter(([k]) => k.startsWith(c + '/')).map(([k, v]) => ({ id: k.slice(c.length + 1), ...v })), t = new Date();
  const now = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5 + (t.getHours() + t.getMinutes() / 60) / 24;
  const g = self.Model.alerta(of('products'), of('orders').filter(o => /^\d{4}-\d\d-\d\d$/.test(o.date)), Object.fromEntries(of('list').map(x => [x.id, x])), now).sugerencias;
  const old = new Set((docs.find(([k]) => k === 'meta/alert') || [0, {}])[1].ids || []), nue = g.filter(x => !old.has(x.id));
  const w = db.transaction('docs', 'readwrite'); w.objectStore('docs').put({ ids: g.map(x => x.id) }, 'meta/alert'); await new Promise((ok, no) => { w.oncomplete = ok; w.onerror = no; }); db.close();
  if (self.navigator.setAppBadge) await (g.length ? self.navigator.setAppBadge(g.length) : self.navigator.clearAppBadge()).catch(() => { });
  if (nue.length) await self.registration.showNotification('Se está acabando', { body: nue.slice(0, 6).map(x => x.nombre).join(', ') + (nue.length > 6 ? ' y ' + (nue.length - 6) + ' más' : ''), icon: 'icons/icono-192.png', tag: 'sugerencias' });
  return nue.length;
}
self.addEventListener('periodicsync', e => { if (e.tag === 'revisar') e.waitUntil(revisar()); });
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => { const w = await self.clients.matchAll({ type: 'window' }); return w[0] ? w[0].focus() : self.clients.openWindow('./#falta'); })()); });
