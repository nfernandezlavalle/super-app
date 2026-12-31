// Datos en el teléfono (IndexedDB) y conexión opcional con la API de Claude usando la clave de cada persona.
(function () {
  const NAME = 'quefalta', open = () => new Promise((ok, no) => { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore('docs'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const done = t => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); });
  const mem = new Map(), subs = [], ch = 'BroadcastChannel' in self ? new BroadcastChannel(NAME) : null; let idb;
  const copy = v => JSON.parse(JSON.stringify(v));
  const snap = c => { const pre = c + '/', docs = [...mem].filter(([k]) => k.startsWith(pre)).map(([k, v]) => ({ id: k.slice(pre.length), exists: true, data: () => copy(v) })); return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } }; };
  const fire = p => { const c = p && p.split('/')[0]; subs.forEach(s => (!c || s.c === c) && s.f(snap(s.c))); };
  // Escribe en el teléfono y, si hay cuenta de la casa, también manda el cambio
  async function write(entries) { await apply(entries); window.Nube?.push(entries); }
  async function apply(entries) { // [[ruta, dato | null]]
    const t = idb.transaction('docs', 'readwrite'), st = t.objectStore('docs'); entries.forEach(([k, v]) => v === null ? st.delete(k) : st.put(v, k)); await done(t);
    entries.forEach(([k, v]) => v === null ? mem.delete(k) : mem.set(k, v)); if (entries.length === 1) fire(entries[0][0]); else fire(); ch && ch.postMessage(1);
  }
  const merge = (a, b) => { for (const k in b) a[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? merge(a[k] && typeof a[k] === 'object' ? { ...a[k] } : {}, b[k]) : b[k]; return a; };
  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const doc = p => ({ id: p.split('/').pop(), path: p, set: d => write([[p, copy(d)]]), update: async d => { if (!mem.has(p)) throw { code: 'invalid_argument' }; await write([[p, merge(copy(mem.get(p)), copy(d)), copy(d)]]); }, delete: () => write([[p, null]]) });
  const db = { doc, collection: c => ({ doc: i => doc(c + '/' + (i || id())), add: async d => { const r = doc(c + '/' + id()); await r.set(d); return r; }, onSnapshot: f => { const s = { c, f }; subs.push(s); setTimeout(() => f(snap(c))); return () => subs.splice(subs.indexOf(s), 1); } }) };
  async function reload() { const t = idb.transaction('docs'), s = t.objectStore('docs'), k = s.getAllKeys(), v = s.getAll(); await done(t); mem.clear(); k.result.forEach((x, i) => mem.set(x, v.result[i])); }
  const ready = (async () => {
    idb = await open(); await reload();
    if (!mem.has('meta/inicio')) await write([...self.CATALOGO.map(({ id, ...p }) => ['products/' + id, { ...p, skus: {}, checks: [] }]), ['meta/inicio', { v: 1, at: Date.now() }]]);
    if (ch) ch.onmessage = async () => { await reload(); fire(); };
    navigator.storage?.persist?.().catch(() => { });
    return db;
  })();

  // ---- Claude, solo si la persona cargó su clave ----
  const getKey = () => { try { return localStorage.getItem('qf_clave') || ''; } catch { return ''; } };
  const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b); });
  async function json(prompt, o = {}) {
    const content = []; for (const i of o.images || []) content.push({ type: 'image', source: { type: 'base64', media_type: i.type || 'image/jpeg', data: await b64(i) } });
    content.push({ type: 'text', text: prompt }); let r;
    try { r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': getKey(), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: 'claude-sonnet-5-6', max_tokens: 8000, messages: [{ role: 'user', content }] }) }); } catch { throw { code: 'offline' }; }
    if (!r.ok) throw { code: { 401: 'clave', 403: 'clave', 429: 'rate_limited', 400: 'pedido', 404: 'modelo' }[r.status] || 'upstream_error' };
    const t = ((await r.json()).content || []).filter(c => c.type === 'text').map(c => c.text).join(''), a = t.search(/[[{]/), z = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}'));
    try { return JSON.parse(t.slice(a, z + 1)); } catch { throw { code: 'invalid_json' }; }
  }
  const sample = { json, limits: async () => ({ images: { maxCount: 10 } }) };
  window.claude = { use: async n => {
    if (n === 'db') return ready; if (n !== 'sample') return null; if (getKey()) return sample; // con clave propia usa Claude; con la cuenta de la casa, Gemini
    if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
    return window.Nube?.active() ? window.Nube.ia : null;
  } };

  window.Local = {
    ready, apply, all: () => mem, getKey, setKey: k => { try { k ? localStorage.setItem('qf_clave', k) : localStorage.removeItem('qf_clave'); return true; } catch { return false; } },
    export: () => ({ app: 'que-falta-en-casa', version: 1, fecha: new Date().toISOString(), docs: Object.fromEntries([...mem].filter(([k]) => /^(products|orders|list)\//.test(k))) }),
    async import(j) {
      if (j?.app !== 'que-falta-en-casa' || !j.docs || typeof j.docs !== 'object') throw Error('formato');
      const ok = Object.entries(j.docs).filter(([k, v]) => /^(products|orders|list)\/[\w.~:@+-]{1,120}$/.test(k) && v && typeof v === 'object' && !Array.isArray(v) && (!k.startsWith('products/') || typeof v.name === 'string') && (!k.startsWith('orders/') || (/^\d{4}-\d\d-\d\d$/.test(v.date) && Array.isArray(v.items))));
      if (!ok.some(([k]) => k.startsWith('products/'))) throw Error('formato');
      const keep = new Set(ok.map(([k]) => k)); await write([...[...mem.keys()].filter(k => /^(products|orders|list)\//.test(k) && !keep.has(k)).map(k => [k, null]), ...ok.map(([k, v]) => [k, copy(v)])]); return ok.length;
    }
  };
})();
