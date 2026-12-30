// Ajustes: instalar, avisos, clave de Claude y copia de seguridad. Todo queda en el teléfono.
{
  const d = document.getElementById('cfgd'), q = s => d.querySelector(s), ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; let prompt = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; if (d.open) draw(); });
  async function alertState() {
    if (!('Notification' in window) || !navigator.serviceWorker) return 'no';
    const reg = await navigator.serviceWorker.getRegistration(); if (!reg || !('periodicSync' in reg)) return 'no';
    return Notification.permission === 'granted' && (await reg.periodicSync.getTags()).includes('revisar') ? 'on' : 'off';
  }
  async function draw(note = '') {
    const a = await alertState(), k = window.Local.getKey();
    d.innerHTML = `<h2 style="margin-top:0">Ajustes</h2><p id="cn" role="status"></p>
    ${installed() ? '' : `<section><h3>Instalar en el teléfono</h3>${prompt ? '<p>Queda como una app más, y funciona sin internet.</p><button class="p" data-a="inst">Instalar</button>' : ios ? '<p>En Safari, tocá Compartir y después “Agregar a inicio”.</p>' : '<p>En el menú del navegador, elegí “Instalar app” o “Agregar a pantalla principal”.</p>'}</section>`}
    <section><h3>Avisos</h3>${a === 'on' ? '<p>Activados. El teléfono revisa solo, más o menos una vez por día, y avisa si hay sugerencias nuevas.</p><button class="s" data-a="aoff">Desactivar</button>' : a === 'off' ? `<p>Revisa solo, más o menos una vez por día; la hora la decide el teléfono.${installed() ? '' : ' Primero instalá la app.'}</p><button class="p" data-a="aon" ${installed() ? '' : 'disabled'}>Activar avisos</button>` : `<p>${ios ? 'El iPhone no permite que una app web avise sola con la app cerrada.' : 'Este navegador no permite avisos con la app cerrada. En Android funciona con Chrome y la app instalada.'} Las sugerencias aparecen al abrirla.</p>`}</section>
    <section><h3>Reconocer fotos con Claude</h3><p>${k ? 'Clave cargada en este teléfono.' : 'Opcional. Usa tu propia clave de la API de Claude, que se cobra aparte de la suscripción.'} Las fotos y los textos que analices van directo a Anthropic. Usá una clave con límite de gasto y solo en tu teléfono.</p>${k ? '<button class="s" data-a="kdel">Borrar clave</button>' : '<form id="kf" class="row"><input id="key" class="g" type="password" autocomplete="off" placeholder="sk-ant-…" aria-label="Clave de la API de Claude"><button class="p">Guardar</button></form>'}</section>
    <section><h3>Copia de seguridad</h3><p>Los datos están solo en este teléfono. Guardá una copia, o pasala a otro. La clave no se incluye.</p><div class="row"><button class="p" data-a="exp">Guardar copia</button><button class="s" data-a="imp">Cargar copia</button></div><input type="file" id="bk" accept="application/json,.json" hidden></section>
    <button class="s" data-a="x">Cerrar</button>`;
    q('#cn').textContent = note; const f = q('#kf');
    if (f) f.onsubmit = e => { e.preventDefault(); const v = q('#key').value.trim(); if (!/^sk-ant-/.test(v)) return q('#cn').textContent = 'La clave empieza con sk-ant-.'; if (window.Local.setKey(v)) location.reload(); else q('#cn').textContent = 'No se pudo guardar en este navegador.'; };
    q('#bk').onchange = async e => {
      const file = e.target.files[0]; if (!file) return; let j; try { j = JSON.parse(await file.text()); } catch { return draw('Ese archivo no es una copia de esta app.'); }
      const c = q('#cn'); c.textContent = 'Reemplaza todo lo que hay en este teléfono. '; const b = document.createElement('button'); b.className = 'y'; b.textContent = 'Reemplazar'; b.onclick = async () => { try { await window.Local.import(j); draw('Copia cargada.'); } catch { draw('Ese archivo no es una copia de esta app.'); } }; c.append(b); d.scrollTop = 0;
    };
  }
  d.onclick = async e => {
    if (e.target === d) return d.close(); const a = e.target.closest('button')?.dataset.a; if (!a) return;
    if (a === 'x') d.close();
    if (a === 'inst' && prompt) { const p = prompt; prompt = null; await p.prompt(); draw(); }
    if (a === 'kdel') { window.Local.setKey(''); location.reload(); }
    if (a === 'imp') q('#bk').click();
    if (a === 'exp') {
      const f = new File([JSON.stringify(window.Local.export())], 'que-falta-copia.json', { type: 'application/json' });
      if (ios && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { } return; }
      const l = document.createElement('a'); l.href = URL.createObjectURL(f); l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 9000); q('#cn').textContent = 'Copia descargada.';
    }
    if (a === 'aon') { try { if (await Notification.requestPermission() !== 'granted') return draw('No diste permiso para avisos.'); await (await navigator.serviceWorker.ready).periodicSync.register('revisar', { minInterval: 20 * 36e5 }); draw('Avisos activados.'); } catch { draw('El teléfono no permitió activar los avisos. Usá la app instalada unos días y probá de nuevo.'); } }
    if (a === 'aoff') { await (await navigator.serviceWorker.ready).periodicSync.unregister('revisar'); draw('Avisos desactivados.'); }
  };
  document.getElementById('cfg').onclick = async () => { await draw(); d.showModal(); };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
}
