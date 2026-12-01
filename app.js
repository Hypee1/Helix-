/* HIDDEN CASE 001 — Archivio S.I.C.
 * Tutti i contenuti sono cifrati (AES-GCM, chiave derivata con PBKDF2 dal codice) e compressi.
 * È una meccanica di gioco con una protezione ragionevole del contenuto pubblicato,
 * non un sistema di sicurezza: vedi README.md. */
(() => {
  'use strict';
  const D = window.HC;
  const $ = s => document.querySelector(s);
  const KEY = 'hc001_progress_v1';
  const enc = new TextEncoder();
  let store = load(); let manifest = null; const opened = {};

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { sec: {}, acc: {} }; } catch (e) { return { sec: {}, acc: {} }; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* storage non disponibile */ } }
  const norm = s => (s || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9]/g, '');
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  async function kek(code, salt) {
    const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(salt), iterations: D.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  }
  async function openEntry(entry, code) {
    for (const w of entry.wraps) {
      try {
        const k = await kek(code, w.s);
        const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(w.i) }, k, b64(w.c));
        const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
        const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(entry.iv) }, key, b64(entry.ct));
        const txt = await new Response(new Blob([pt]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
        return JSON.parse(txt);
      } catch (e) { /* chiave sbagliata per questo wrap */ }
    }
    return null;
  }
  async function sha(s) { const h = await crypto.subtle.digest('SHA-256', enc.encode(s)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }

  function show(id) { ['login', 'dash', 'viewer', 'accuse'].forEach(x => $('#' + x).classList.toggle('hidden', x !== id)); window.scrollTo(0, 0); }

  function fx(lines) {
    return new Promise(res => {
      const d = document.createElement('div'); d.className = 'unlockfx'; d.innerHTML = '<div class="l"></div>'; document.body.appendChild(d);
      const l = d.firstChild; let i = 0;
      const t = setInterval(() => { l.textContent += lines[i] + '\n'; i++; if (i >= lines.length) { clearInterval(t); setTimeout(() => { d.remove(); res(); }, 450); } }, 230);
    });
  }

  async function tryLogin(code, silent) {
    const m = await openEntry(D.login, code);
    if (!m) return false;
    manifest = m; store.login = code; save();
    if (!silent) await fx(['> connessione all\'archivio S.I.C. ...', '> verifica credenziali ........ OK', '> decifratura indice fascicolo .. OK', '> accesso consentito']);
    for (const [sid, c] of Object.entries(store.sec)) { const o = await openEntry(D.sec[sid], c); if (o) opened[sid] = o; }
    renderDash(); show('dash'); return true;
  }
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault(); const msg = $('#loginMsg'); const c = norm($('#loginCode').value);
    if (!c) return; msg.className = 'msg warn'; msg.textContent = 'Verifica in corso…';
    if (!(await tryLogin(c))) { msg.className = 'msg err'; msg.textContent = 'Codice non riconosciuto. Lo trovate nella lettera d\'incarico (Busta 01).'; $('#loginForm').classList.add('shake'); setTimeout(() => $('#loginForm').classList.remove('shake'), 400); }
  });

  function renderDash() {
    const f = $('#folders'); f.innerHTML = '';
    let n = 0;
    manifest.order.forEach(sid => {
      const inf = manifest.info[sid]; const isOpen = !!opened[sid]; if (isOpen) n++; const title = isOpen ? inf[0] : inf[4], desc = isOpen ? inf[1] : inf[5], hint = inf[2], busta = inf[3];
      const el = document.createElement('div'); el.className = 'folder ' + (isOpen ? 'open' : 'locked');
      el.innerHTML = `<span class="bust">${esc(busta)}</span><div class="st">${isOpen ? '● SBLOCCATO' : '🔒 BLOCCATO'}</div><h3>${esc(title)}</h3><p>${esc(desc)}</p>` +
        (isOpen ? '<p style="color:var(--gold);font:13px \'IBM Plex Mono\';margin:0">Apri la cartella →</p>' :
          `<div class="hint">${esc(hint)}</div><form class="row" style="margin-top:10px"><input placeholder="codice" autocapitalize="characters" spellcheck="false"><button>Sblocca</button></form><div class="msg"></div>`);
      if (isOpen) el.addEventListener('click', () => openViewer(sid));
      else el.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault(); const inp = el.querySelector('input'); const msg = el.querySelector('.msg'); const c = norm(inp.value); if (!c) return;
        msg.className = 'msg warn'; msg.textContent = 'Decifratura…';
        const o = await openEntry(D.sec[sid], c);
        if (o) { opened[sid] = o; store.sec[sid] = c; save(); await fx(['> codice accettato', '> decifratura contenuti ... OK', '> prove digitali disponibili']); renderDash(); openViewer(sid); }
        else {
          const nm = (manifest.near[sid] || {})[await sha(c)];
          msg.className = 'msg ' + (nm ? 'warn' : 'err'); msg.textContent = nm || 'Codice errato. Rileggete i documenti indicati.';
          el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 400);
        }
      });
      f.appendChild(el);
    });
    $('#prog').classList.remove('hidden'); $('#progtxt').textContent = `${n}/${manifest.order.length}`; $('#progbar').style.width = (100 * n / manifest.order.length) + '%';
  }

  function chat(b) {
    let h = `<div class="phone"><div class="ph"><div class="av">${esc(b.title[0])}</div><div><b>${esc(b.title)}</b><small>${esc(b.sub || '')}</small></div></div><div class="pb">`;
    b.msgs.forEach(([side, text, t]) => {
      if (side === 'sys') h += `<div class="sysm"><span>${esc(text)}</span></div>`;
      else if (side === 'draft') h += `<div class="draft"><small>BOZZA NON INVIATA · ${esc(t)}</small><span>${esc(text)}</span></div>`;
      else h += `<div class="b ${side}">${esc(text)}<span class="t">${esc(t)}</span></div>`;
    });
    return h + '</div></div>';
  }
  function block(b) {
    switch (b.type) {
      case 'intro': return `<div class="block intro">${b.html}</div>`;
      case 'chat': return `<div class="block"><h4>Chat — ${esc(b.title)}</h4>${chat(b)}</div>`;
      case 'gallery': return `<div class="block"><h4>Fotografie</h4><div class="gal">${b.items.map(([svg, c]) => `<figure>${svg}<figcaption>${esc(c)}</figcaption></figure>`).join('')}</div></div>`;
      case 'log': return `<div class="block"><h4>${esc(b.title)}</h4><div style="overflow-x:auto"><table class="lg${b.hand ? ' hand' : ''}"><tr>${b.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${b.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div></div>`;
      case 'transcript': return `<div class="block tr"><h4>${esc(b.title)}</h4>${b.lines.map(([w, x]) => `<div class="ln${w ? '' : ' st'}"><div class="w">${esc(w)}</div><div class="x">${esc(x)}</div></div>`).join('')}</div>`;
      case 'doc': return `<div class="block doc"><h4>${esc(b.title)}</h4>${b.html}</div>`;
    }
    return '';
  }
  function openViewer(sid) {
    const [title, desc, , busta] = manifest.info[sid];
    $('#viewerHead').innerHTML = `<div class="vhead"><div class="kicker">PROVA DIGITALE · ${esc(busta.toUpperCase())}</div><h2>${esc(title)}</h2><p class="sub">${esc(desc)}</p></div>`;
    $('#viewerBody').innerHTML = opened[sid].map(block).join('');
    show('viewer');
  }
  $('#btnBack').onclick = () => show('dash'); $('#btnBack2').onclick = () => show('dash');

  function confirmBox(html) {
    return new Promise(res => { $('#modalBody').innerHTML = html; $('#modal').classList.remove('hidden'); $('#mYes').onclick = () => { $('#modal').classList.add('hidden'); res(true); }; $('#mNo').onclick = () => { $('#modal').classList.add('hidden'); res(false); }; });
  }
  $('#btnReset').onclick = async () => {
    if (await confirmBox('<h3 style="font-family:Oswald;margin-top:0">Azzerare i progressi?</h3><p>Tutte le cartelle torneranno bloccate e il modulo di accusa verrà svuotato <b>su questo dispositivo</b>. Operazione irreversibile.</p>')) {
      try { localStorage.removeItem(KEY); } catch (e) {} location.reload();
    }
  };

  $('#btnAccuse').onclick = () => {
    const f = $('#accForm'); f.innerHTML = '';
    manifest.acc.forEach(([id, q, pts]) => {
      const d = document.createElement('div'); d.className = 'qa';
      d.innerHTML = `<label><span>${esc(id)}. ${esc(q)}</span><span>${pts} pt</span></label><textarea data-id="${esc(id)}"></textarea>`;
      const ta = d.querySelector('textarea'); ta.value = store.acc[id] || ''; ta.addEventListener('input', () => { store.acc[id] = ta.value; save(); });
      f.appendChild(d);
    });
    $('#accDone').classList.add('hidden'); f.classList.remove('hidden'); $('#btnSubmitAcc').classList.remove('hidden');
    show('accuse');
  };
  $('#btnSubmitAcc').onclick = async () => {
    if (!(await confirmBox('<h3 style="font-family:Oswald;margin-top:0">Consegnare l\'accusa?</h3><p>Dopo la consegna il G.M. leggerà la soluzione. Siete sicuri della vostra ricostruzione?</p>'))) return;
    const out = manifest.acc.map(([id, q]) => `<div class="q">${esc(id)}. ${esc(q)}</div><div>${esc(store.acc[id] || '—').replace(/\n/g, '<br>')}</div>`).join('');
    $('#accDone').innerHTML = `<div class="accsum"><h3>ACCUSA CONSEGNATA — ${new Date().toLocaleString('it-IT')}</h3>${out}<p style="margin-top:16px"><b>Mostrate questa schermata al Game Master.</b></p></div>`;
    $('#accForm').classList.add('hidden'); $('#btnSubmitAcc').classList.add('hidden'); $('#accDone').classList.remove('hidden'); window.scrollTo(0, 0);
  };

  if (!window.crypto || !crypto.subtle || !window.DecompressionStream) {
    $('#loginMsg').className = 'msg err'; $('#loginMsg').textContent = 'Questo browser non supporta la decifratura (serve HTTPS o un browser aggiornato). Usate il backup cartaceo.';
  }
  const deep = location.hash.replace('#', '');
  if (store.login) tryLogin(store.login, true).then(ok => { if (ok && deep && opened[deep]) openViewer(deep); });
})();
