// Entiende frases como "agrega huevos, dos detergentes y esponjitas". Sirve en la página y en Node.
(function (root) {
  const NUM = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30, medio: .5, media: .5 };
  const UNI = { kilo: 'kg', kg: 'kg', litro: 'L', docena: 'doc', paquete: 'paquete', bolsa: 'bolsa', caja: 'caja', bandeja: 'bandeja', pote: 'pote', botella: 'botella', lata: 'lata', rollo: 'rollo', malla: 'malla', sobre: 'sobre', unidad: 'un' };
  const STOP = new Set('de del la el las los al para en con y e lo unos unas mas tambien'.split(' '));
  const VERB = /^(?:(?:hola|claude|ok|oye|por favor|porfa|me|nos|se|a|la|lista|y|tambien|que|hay que|tenemos que|tengo que|puedes|podes|quiero|necesito|necesitamos|falta|faltan|acabo|acabaron|agrega|agregar|agregame|anade|anadir|anadime|anota|anotar|anotame|pon|pone|poner|poneme|ponme|suma|sumar|sumame|compra|comprar|compremos)\b[\s,:]*)+/;
  const DEL = /^(?:(?:por favor|porfa)[\s,]*)?(?:quita|quitar|quitame|saca|sacar|sacame|elimina|eliminar|borra|borrar)\b[\s,:]*/;
  const TAIL = /[\s,]*(?:(?:a|en|de) (?:la|mi) lista(?: de (?:las )?compras| del super(?:mercado)?)?|por favor|porfa|gracias)[\s,.]*$/;
  const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const sing = t => t.length > 4 ? t.replace(/([aeiou])s$/, '$1').replace(/([lnrd])es?$/, '$1') : t;
  const stem = t => { t = sing(t); const d = t.replace(/(?:ec|c)?it[oa]$/, ''); return (d.length >= 4 && d !== t ? d : t).replace(/[aeo]$/, ''); };
  const near = (a, b) => { // igual, o un error de una letra en palabras largas
    if (a === b) return true; if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
  };
  const words = s => plain(s).split(/[^a-z0-9.]+/).filter(Boolean);
  const stems = ws => ws.filter(w => !STOP.has(w)).map(stem);

  function matcher(products) {
    const P = products.filter(p => !p.off).map(p => ({ p, k: stems(words(p.name)) }));
    return ws => { // -> {p} si es claro, {many} si hay varios, null si ninguno
      const k = stems(ws); if (!k.length) return null;
      const all = P.filter(x => k.every(t => x.k.some(u => near(t, u)))), eq = all.filter(x => x.k.length === k.length);
      return eq.length === 1 ? { p: eq[0].p } : all.length === 1 ? { p: all[0].p } : all.length ? { many: true } : null;
    };
  }
  // saca cantidad y unidad del comienzo
  function amount(ws) {
    let i = 0, q = null, u = null;
    if (/^\d+(\.\d+)?$/.test(ws[0] || '')) q = +ws[i++]; else if (NUM[ws[0]] != null) q = NUM[ws[i++]];
    const n = UNI[sing(ws[i] || '')]; if (n && ws.length > i + 1) { u = n; i++; if (q == null) q = 1; if (ws[i] === 'de') i++; }
    if (u === 'doc') { q *= 12; u = 'un'; }
    return { q, u, rest: ws.slice(i) };
  }
  const fits = (p, a) => a.q == null || (a.u ? a.u === p.unit : p.unit !== 'kg');

  // -> {del, items:[{id?, name, qty|null}], unsure} ; unsure: conviene que lo interprete Claude
  function parse(text, products) {
    let raw = text.trim().replace(/(\d),(\d)/g, '$1.$2'), t = plain(raw); if (t.length !== raw.length) raw = t;
    const d = t.match(DEL), v = d || t.match(VERB), cut = v ? v[0].length : 0; t = t.slice(cut); raw = raw.slice(cut);
    for (let m; (m = t.match(TAIL)) && m[0];) { t = t.slice(0, m.index); raw = raw.slice(0, m.index); }
    const match = matcher(products), items = []; let unsure = false;
    const push = (p, a) => { if (!fits(p, a)) unsure = true; const o = items.find(x => x.id === p.id), qty = a.q != null && fits(p, a) ? a.q : null; if (o) o.qty = o.qty ?? qty; else items.push({ id: p.id, name: p.name, qty }); };
    for (const part of raw.split(/\s*(?:[,;\n•]+|\.(?!\d)|\s(?:y|e|más|mas|también|tambien)\s)\s*/i)) {
      const ws = words(part); if (!ws.length) continue;
      const a = amount(ws); if (!stems(a.rest).length) { unsure = true; continue; }
      const m = match(a.rest); if (m?.p) { push(m.p, a); continue; }
      // sin comas: "huevos detergente esponjas"
      const seg = []; let i = 0, hit = 0, miss = 0;
      while (i < ws.length) {
        if (STOP.has(ws[i])) { i++; continue; }
        let ok = false; for (let j = Math.min(ws.length, i + 6); j > i; j--) { const b = amount(ws.slice(i, j)), r = stems(b.rest).length && !STOP.has(ws[j - 1]) && match(b.rest); if (r?.p) { seg.push([r.p, b]); i = j; hit++; ok = true; break; } }
        if (!ok) { miss++; i++; }
      }
      if (hit > 1 && !miss) { seg.forEach(s => push(...s)); continue; }
      if (hit && miss && hit + miss > 2 || a.rest.length > 4) unsure = true;
      let sk = 0; while (sk < a.rest.length - 1 && STOP.has(a.rest[sk])) sk++;
      const label = part.trim().split(/\s+/).slice(ws.length - a.rest.length + sk).join(' ');
      if (!label) { unsure = true; continue; }
      if (!items.some(x => plain(x.name) === plain(label))) items.push({ name: label[0].toUpperCase() + label.slice(1, 80), qty: a.q });
    }
    return { del: !!d, items, unsure };
  }
  const api = { parse, plain };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Dictado = api;
})(typeof window !== 'undefined' ? window : globalThis);
