// Modelo de "Qué falta": lee boletas y proyecta stock. Sirve en la página y en Node.
(function (root) {
  const DAY = 864e5;
  const num = s => Number(String(s).replace(/\./g, '').replace(',', '.'));
  const skuKey = c => (/^24\d{11}$/.test(c) ? c.slice(0, 7) : c); // los pesables llevan el peso en el código
  const dayN = d => Math.round(Date.UTC(+d.slice(0, 4), d.slice(5, 7) - 1, +d.slice(8, 10)) / DAY);

  // Texto de la boleta PDF de Jumbo -> {op, date, total, items:[[sku, nombre, cantidad, 'un'|'kg', precio]]}
  function parseBoleta(text) {
    const op = (text.match(/OP:\s*(\d+)/) || [])[1];
    const d = text.match(/(\d\d)\/(\d\d)\/(\d\d)\s+(\d\d:\d\d)/);
    if (!op || !d) return null;
    let pend = null, total = null; const items = [];
    for (let l of text.split('\n')) {
      l = l.trim().replace(/\s+/g, ' ');
      let m;
      if ((m = l.match(/^([\d.,]+)( KG)? X \$ ?([\d.]+)$/))) pend = [num(m[1]), m[2] ? 'kg' : 'un'];
      else if ((m = l.match(/^TOTAL \$ ?([\d.]+)/))) { total = num(m[1]); break; }
      else if ((m = l.match(/^(\d{6,14}) (.+?) (-?[\d.]+)$/))) {
        const q = pend || [1, 'un']; pend = null;
        items.push([skuKey(m[1]), m[2], q[0], q[1], num(m[3])]);
      }
    }
    return { op, date: `20${d[3]}-${d[2]}-${d[1]}`, t: d[4], total, items };
  }

  // sku -> [producto, factor a la unidad del producto]
  function skuIndex(products) {
    const ix = {};
    for (const p of products) for (const k in p.skus || {}) ix[k] = [p.id, p.skus[k]];
    for (const p of products) ix['p:' + p.id] = [p.id, 1]; // compras cargadas a mano
    return ix;
  }

  function purchases(products, orders) {
    const ix = skuIndex(products), by = {}, unknown = {};
    for (const o of orders) for (const it of o.items || []) {
      const h = ix[it[0]];
      if (!h) { unknown[it[0]] = it; continue; }
      const day = dayN(o.date), a = (by[h[0]] = by[h[0]] || {}), t = o.t ? (+o.t.slice(0, 2) + o.t.slice(3, 5) / 60) / 24 : 0;
      const b = (a[day] = a[day] || { d: day, q: 0, price: 0, names: [] }), q = it[2] * h[1];
      b.q += q; b.price += it[4] || 0; b.d = Math.max(b.d, day + t); b.names.push(it[1]);
    }
    const out = {};
    for (const id in by) out[id] = Object.values(by[id]).sort((a, b) => a.d - b.d);
    return { by: out, unknown };
  }

  const median = a => { a = [...a].sort((x, y) => x - y); const n = a.length; return n ? (a[(n - 1) >> 1] + a[n >> 1]) / 2 : 0; };

  // Proyección de un producto. checks: [{d (día con decimales), q, src}] son conteos reales y mandan sobre la estimación.
  function project(p, buys, today) {
    buys = (buys || []).filter(b => b.d <= today);
    const checks = (p.checks || []).filter(c => c.d <= today + 1).sort((a, b) => a.d - b.d);
    const r = { id: p.id, buys, n: buys.length, usual: median(buys.slice(-6).map(b => b.q)), rate: 0, every: 0 };
    const last = buys[buys.length - 1];
    // "Ahora no" = todavía queda: esa compra dura más de lo pensado. Se supone que alcanza un 25% más (2 a 14 días) antes de volver a sugerir.
    const still = (p.still || []).filter(d => d <= today + 1).sort((a, b) => a - b);
    const extra = el => Math.min(14, Math.max(2, el * 0.25)) + 3;
    if (buys.length >= 3) {
      let q = 0, t = 0; const gaps = [];
      for (let i = 0; i < buys.length; i++) {
        const b = buys[i], closed = i + 1 < buys.length, end = closed ? buys[i + 1].d : today;
        const w = Math.pow(0.5, (today - b.d) / 60), out = checks.find(c => c.q === 0 && c.d > b.d && c.d <= end);
        const s = still.filter(d => d > b.d && d <= end).pop();
        let gap = closed ? end - b.d : 0;
        if (closed) gaps.push(gap);
        if (out) gap = Math.max(0.5, out.d - b.d); // se sabe cuándo se acabó
        else if (s != null) gap = Math.max(gap, s - b.d + extra(s - b.d)); // se sabe que a esa fecha quedaba
        if (gap) { const k = !closed ? 1.5 : 1; q += k * w * b.q; t += k * w * gap; }
      }
      r.rate = q / Math.max(t, 1); r.every = median(gaps);
      // muy por encima del ritmo habitual sin comprar: probablemente ya no se compra
      if (today - Math.max(last.d, still[still.length - 1] || 0) > Math.max(21, 2.5 * r.every) && !(checks.length && checks[checks.length - 1].d > last.d)) r.stale = true;
    }
    // Aprende del consumo real entre conteos
    if (checks.length >= 2) {
      const a = checks[Math.max(0, checks.length - 5)], b = checks[checks.length - 1], span = b.d - a.d;
      const inn = buys.filter(x => x.d > a.d && x.d <= b.d).reduce((s, x) => s + x.q, 0);
      const used = a.q + inn - b.q;
      if (span >= 5 && used > 0) { const w = Math.min(0.7, span / 30); r.rate = r.rate ? r.rate * (1 - w) + (used / span) * w : used / span; r.learned = true; }
    }
    const lc = checks[checks.length - 1], ls = still[still.length - 1];
    if (r.rate && lc && lc.q > 0 && ls > lc.d && !(last && last.d > lc.d)) r.rate = Math.min(r.rate, lc.q / (ls - lc.d + extra(ls - lc.d)));
    if (p.rate) r.rate = p.rate; // ritmo fijado a mano
    // Simula el stock. Sin conteos, una compra nueva supone que lo anterior se terminó.
    const ev = [...buys.map(b => ({ d: b.d, q: b.q })), ...checks.map(c => ({ d: c.d, set: c.q })), ...still.map(d => ({ d, still: 1 }))].sort((a, b) => a.d - b.d || (a.set == null ? -1 : 1));
    let s = 0, from = 0, at = ev.length ? ev[0].d : today, sure = false;
    for (const e of ev) {
      s = Math.max(0, s - r.rate * (e.d - at)); at = e.d;
      if (e.still) { s = Math.max(s, r.rate * extra(e.d - from)); continue; }
      from = e.d;
      if (e.set != null) { s = e.set; sure = true; }
      else { sure = sure && checks.some(c => c.d <= e.d && e.d - c.d < 21); s = (sure ? s : 0) + e.q; }
    }
    r.stock = Math.max(0, s - r.rate * Math.max(0, today - at));
    if (r.stock > 0) r.stale = false;
    r.full = Math.max(r.usual || 0, r.stock, 1e-9);
    r.lasts = r.rate && r.usual ? r.usual / r.rate : null; // días que dura en promedio una compra habitual
    r.days = r.rate ? r.stock / r.rate : null;
    r.lastBuy = last ? last.d : null;
    const chk = checks[checks.length - 1];
    r.checked = chk && (!last || chk.d >= last.d) ? chk : null;
    r.known = !!(r.rate || r.checked);
    // estado: fin | pronto | semana | ok | nd
    if (p.off) r.state = 'off';
    else if (r.checked && r.stock <= 1e-6) r.state = 'fin';
    else if (r.stale) r.state = 'nd';
    else if (!r.rate) r.state = r.checked ? 'ok' : 'nd';
    else r.state = r.days < 0.75 ? 'fin' : r.days <= 3 ? 'pronto' : r.days <= 7 ? 'semana' : 'ok';
    return r;
  }

  function forecast(products, orders, today) {
    const { by, unknown } = purchases(products, orders);
    return { rows: products.map(p => ({ ...project(p, by[p.id], today), p })), unknown };
  }

  // Lista de compras: cada documento de `list` es algo agregado. Sale solo cuando llega una compra posterior.
  const inList = (r, l) => !!l && !l.name && !(r.lastBuy > l.d);
  const step = p => (p.unit === 'kg' ? 0.5 : p.id === 'huevos' ? 6 : 1);
  const buyQty = r => { const q = r.usual || step(r.p), s = r.p.unit === 'kg' ? 0.5 : 1; return Math.max(s, Math.round(q / s) * s); };
  // Regla de sugerencias: se acabó o alcanza para 3 días o menos, no está en la lista y no se pospuso.
  const suggest = (rows, list, now) => rows.filter(r => ['fin', 'pronto'].includes(r.state) && !inList(r, list[r.id]) && !(r.p.snooze > now)).sort((a, b) => b.n - a.n);
  function alerta(products, orders, list, now) {
    const f = forecast(products, orders, now);
    return { sugerencias: suggest(f.rows, list, now).map(r => ({ id: r.id, nombre: r.p.name, comprar: buyQty(r), unidad: r.p.unit, dias: +(r.days || 0).toFixed(1), duraPromedio: Math.round(r.lasts || 0), ultimaCompraHace: r.lastBuy ? Math.floor(now) - Math.floor(r.lastBuy) : null })), sinClasificar: f.unknown };
  }

  const api = { inList, step, buyQty, suggest, alerta, DAY, num, skuKey, dayN, parseBoleta, skuIndex, purchases, project, forecast, median };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Model = api;
})(typeof window !== 'undefined' ? window : globalThis);
