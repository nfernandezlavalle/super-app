// Cuenta de la casa (opcional): mantiene igual los datos de los teléfonos que entran con el mismo mail.
// El teléfono sigue leyendo y escribiendo su copia local; esto la sincroniza con Firestore.
// La configuración es pública por diseño: el acceso lo controlan la clave de la cuenta y las reglas de Firestore.
(function () {
  const CONFIG = { apiKey: 'AIzaSyB4-UhuZhAdDrIWw7R1V8HbpQSjocq77Zg', authDomain: 'super-app-809b3.firebaseapp.com', projectId: 'super-app-809b3', storageBucket: 'super-app-809b3.firebasestorage.app', messagingSenderId: '748486966483', appId: '1:748486966483:web:3395c0d44058cf1cbce826' };
  const COL = ['products', 'orders', 'list'], ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } } };
  const st = { user: null, status: '', live: false }, watchers = []; let auth, fs, off = [], base = '', loading;
  const tell = s => { if (s != null) st.status = s; watchers.forEach(f => f(st)); };
  // Firestore no admite listas dentro de listas: los productos de una compra viajan como texto
  const enc = (k, v) => k.startsWith('orders/') && Array.isArray(v.items) ? { ...v, items: JSON.stringify(v.items) } : v;
  const dec = (k, v) => { if (k.startsWith('orders/') && typeof v.items === 'string') { try { return { ...v, items: JSON.parse(v.items) }; } catch { return { ...v, items: [] }; } } return v; };
  const canon = v => Array.isArray(v) ? '[' + v.map(canon) + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])) + '}' : JSON.stringify(v);
  const ref = k => FB.doc(fs, base + k);

  function load() {
    return loading = loading || (async () => {
      if (!window.FB) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/firebase.js'; s.onload = ok; s.onerror = () => { loading = null; no({ code: 'auth/network-request-failed' }); }; document.head.append(s); });
      const app = FB.initializeApp(CONFIG);
      auth = FB.initializeAuth(app, { persistence: [FB.indexedDBLocalPersistence, FB.browserLocalPersistence] });
      fs = FB.initializeFirestore(app, { localCache: FB.persistentLocalCache({ tabManager: FB.persistentMultipleTabManager() }) }); // guarda los cambios hechos sin internet
    })();
  }
  const fail = e => { console.warn('nube', e?.code || e); if (/permission/.test(e?.code || '')) { stop(); tell('La cuenta entró, pero las reglas de Firestore no le dan acceso. Revisá que el UID esté bien pegado y publicado.'); } else if (/exhausted/.test(e?.code || '')) tell('Se alcanzó el límite gratuito de hoy. Se pone al día mañana.'); };
  function stop() { off.forEach(f => f()); off = []; st.live = false; }

  // Manda cambios del teléfono: [[ruta, dato | null, parche?]]
  function push(ops) {
    if (!st.live) return; const w = ops.filter(([k]) => COL.includes(k.split('/')[0]));
    for (let i = 0; i < w.length; i += 400) { const b = FB.writeBatch(fs); for (const [k, v, patch] of w.slice(i, i + 400)) v === null ? b.delete(ref(k)) : patch ? b.set(ref(k), enc(k, patch), { merge: true }) : b.set(ref(k), enc(k, v)); b.commit().catch(fail); }
  }
  // Trae cambios: deja la copia local igual a la nube. Solo borra cuando la respuesta viene del servidor.
  let chain = Promise.resolve();
  function pull(c, snap) {
    const full = !snap.metadata.fromCache, far = new Map(snap.docs.map(d => [c + '/' + d.id, d.data()]));
    chain = chain.then(async () => {
      if (!st.live) return; const mem = window.Local.all(), out = [];
      for (const [k, v] of far) { const x = dec(k, v); if (!mem.has(k) || canon(mem.get(k)) !== canon(x)) out.push([k, x]); }
      if (full) for (const k of mem.keys()) if (k.startsWith(c + '/') && !far.has(k)) out.push([k, null]);
      if (out.length) await window.Local.apply(out); tell(full ? 'Sincronizado' : 'Sin conexión: los cambios se suben cuando vuelva internet');
    }).catch(e => console.warn('nube', e));
  }
  function start(user) { stop(); st.user = user; base = 'casas/' + user.uid + '/'; st.live = true; tell('Conectando…'); off = COL.map(c => FB.onSnapshot(FB.collection(fs, base + c), { includeMetadataChanges: true }, s => pull(c, s), fail)); }

  const used = m => [...m].some(([k, v]) => k.startsWith('orders/') || k.startsWith('list/') || (k.startsWith('products/') && (v.checks?.length || v.still?.length)));
  function union(a, b) { // a: teléfono, b: nube
    const m = new Map(a); for (const [k, v] of b) { const o = m.get(k); if (o && k.startsWith('products/')) { const ch = new Map([...(o.checks || []), ...(v.checks || [])].map(c => [c.d, c])); m.set(k, { ...o, ...v, skus: { ...o.skus, ...v.skus }, checks: [...ch.values()].sort((x, y) => x.d - y.d).slice(-12), ...(o.still || v.still ? { still: [...new Set([...(o.still || []), ...(v.still || [])])].sort((x, y) => x - y).slice(-12) } : {}) }); } else m.set(k, v); }
    return m;
  }
  // Primera vez en este teléfono: decide qué hacer con lo que ya tenía. elegir() devuelve 'unir' | 'nube' | null
  async function first(user, elegir) {
    base = 'casas/' + user.uid + '/'; const far = new Map(); for (const c of COL) (await FB.getDocsFromServer(FB.collection(fs, base + c))).docs.forEach(d => far.set(c + '/' + d.id, dec(c + '/' + d.id, d.data())));
    const mine = new Map([...window.Local.all()].filter(([k]) => COL.includes(k.split('/')[0]))); let how = 'unir';
    if (used(far) && used(mine)) how = await elegir(); else if (used(far)) how = 'nube'; if (!how) return false;
    if (how === 'unir') { const m = union(mine, far), up = [...m].filter(([k, v]) => !far.has(k) || canon(far.get(k)) !== canon(v)); for (let i = 0; i < up.length; i += 400) { const b = FB.writeBatch(fs); up.slice(i, i + 400).forEach(([k, v]) => b.set(ref(k), enc(k, v))); await b.commit(); } await window.Local.apply([...m]); }
    else await window.Local.apply([...[...mine.keys()].filter(k => !far.has(k)).map(k => [k, null]), ...far]);
    ls.set('qf_casa', user.uid); return true;
  }
  // Reconocimiento con Gemini (Firebase AI Logic), solo para quien entró con la cuenta de la casa: así nadie más gasta el cupo.
  // Va en una conexión aparte para que App Check no toque la sincronización. La clave de reCAPTCHA es pública.
  const RECAPTCHA = '6LdH7VUuAAAAAKN7Uq311YC3lxcPOealSbeZOljx', MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite']; let ia;
  const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b); });
  async function json(prompt, o = {}) {
    try { await load(); } catch { throw { code: 'offline' }; }
    if (!ia) { const app = FB.initializeApp(CONFIG, 'ia'); FB.initializeAppCheck(app, { provider: new FB.ReCaptchaEnterpriseProvider(RECAPTCHA), isTokenAutoRefreshEnabled: false }); ia = FB.getAI(app, { backend: new FB.GoogleAIBackend() }); }
    const parts = [{ text: prompt }]; for (const i of o.images || []) parts.push({ inlineData: { mimeType: i.type || 'image/jpeg', data: await b64(i) } });
    let err; for (const model of MODELS) {
      try {
        const t = (await FB.getGenerativeModel(ia, { model, generationConfig: { responseMimeType: 'application/json' } }, { timeout: 90000 }).generateContent(parts)).response.text(), a = t.search(/[[{]/), z = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}'));
        try { return JSON.parse(t.slice(a, z + 1)); } catch { throw { code: 'invalid_json' }; }
      } catch (e) {
        console.warn('gemini', model, e?.code, e?.message); const s = e?.customErrorData?.status, m = String(e?.message || '');
        err = { code: e?.code === 'invalid_json' ? 'invalid_json' : s === 429 ? 'rate_limited' : s === 401 || s === 403 || /app-?check|recaptcha/i.test(m) ? 'verificacion' : !navigator.onLine || (!s && /fetch|network/i.test(m)) ? 'offline' : 'upstream_error', message: m };
        if (!(s === 429 || s === 404 || s >= 500)) break; // con cupo agotado o modelo caído prueba el liviano
      }
    }
    throw err;
  }
  const iaChanged = () => dispatchEvent(new Event('qf-ia'));
  window.Nube = {
    ia: { json, limits: async () => ({ images: { maxCount: 10 } }) },
    st, push, watch: f => { watchers.push(f); }, active: () => !!ls.get('qf_casa'),
    async login(mail, pass, elegir) { await load(); const { user } = await FB.signInWithEmailAndPassword(auth, mail, pass); try { if (!await first(user, elegir)) { await FB.signOut(auth); return false; } } catch (e) { await FB.signOut(auth).catch(() => { }); throw e; } start(user); iaChanged(); return true; },
    async logout() { stop(); ls.set('qf_casa', null); st.user = null; tell(''); iaChanged(); await FB.signOut(auth); },
    async boot() { if (!ls.get('qf_casa')) return; await window.Local.ready; tell('Conectando…'); try { await load(); } catch { return tell('Sin conexión'); } FB.onAuthStateChanged(auth, u => { if (u && u.uid === ls.get('qf_casa')) { if (!st.live) start(u); } else if (!u && ls.get('qf_casa')) { stop(); st.user = null; tell('Volvé a entrar con la clave en Ajustes para sincronizar.'); } }); }
  };
  window.Nube.boot();
})();
