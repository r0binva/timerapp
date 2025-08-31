
/* App Core - Feature Pack 1
   - Simple router (tabs)
   - Toast + Modal components
   - IndexedDB storage (idb) for persistent data
   - CRUD example for "Items"
   - Search/filter
   - Share API integration
   - Export/Import JSON
   - Network status indicator
*/

// ---------- Tiny utilities ----------
const $ = (sel, root=document) => root.querySelector(sel);
const $$ = (sel, root=document) => [...root.querySelectorAll(sel)];
const fmt = (d) => new Date(d).toLocaleString();

// ---------- Toast ----------
const Toast = (() => {
  const el = document.createElement('div');
  el.style.position = 'fixed';
  el.style.left = '50%';
  el.style.bottom = '24px';
  el.style.transform = 'translateX(-50%)';
  el.style.zIndex = '1000';
  document.body.appendChild(el);

  let timer;
  function show(msg) {
    clearTimeout(timer);
    el.innerHTML = `<div style="background:#10131b;border:1px solid var(--border);color:var(--text);padding:10px 14px;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.35);max-width:80vw;text-align:center">${msg}</div>`;
    timer = setTimeout(()=> el.innerHTML = '', 2500);
  }
  return { show };
})();

// ---------- Modal ----------
const Modal = (() => {
  const wrap = document.createElement('div');
  wrap.style.position = 'fixed';
  wrap.style.inset = '0';
  wrap.style.display = 'none';
  wrap.style.alignItems = 'center';
  wrap.style.justifyContent = 'center';
  wrap.style.background = 'rgba(0,0,0,.35)';
  wrap.style.zIndex = '999';
  wrap.innerHTML = `
    <div id="modal-card" class="card" style="max-width: 560px; width: 92vw;">
      <div id="modal-content"></div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">
        <button id="modal-cancel" class="btn">Stäng</button>
        <button id="modal-ok" class="btn primary">OK</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  const content = $("#modal-content", wrap);
  $("#modal-cancel", wrap).addEventListener('click', ()=>hide(false));
  $("#modal-ok", wrap).addEventListener('click', ()=>hide(true));

  let resolver = null;
  function show(html){
    content.innerHTML = html;
    wrap.style.display = 'flex';
    return new Promise(res => { resolver = res; });
  }
  function hide(ok){
    wrap.style.display = 'none';
    if (resolver){ resolver(ok); resolver = null; }
  }
  return { show, hide };
})();

// ---------- IndexedDB wrapper (very small) ----------
const idb = (() => {
  const DB_NAME = 'appdb';
  const DB_VER = 1;
  const STORE = 'items';

  let _db;
  async function db(){
    if (_db) return _db;
    _db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const d = req.result;
        if(!d.objectStoreNames.contains(STORE)){
          d.createObjectStore(STORE, { keyPath:'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return _db;
  }

  async function all(){
    const d = await db();
    return await new Promise((resolve, reject) => {
      const tx = d.transaction(STORE, 'readonly');
      const store = tx.objectStore(STORE);
      const out = [];
      const req = store.openCursor();
      req.onsuccess = e => {
        const cursor = e.target.result;
        if (cursor){ out.push(cursor.value); cursor.continue(); }
        else resolve(out);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function put(obj){
    const d = await db();
    return await new Promise((resolve, reject) => {
      const tx = d.transaction(STORE, 'readwrite');
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
      tx.objectStore(STORE).put(obj);
    });
  }

  async function del(id){
    const d = await db();
    return await new Promise((resolve, reject) => {
      const tx = d.transaction(STORE, 'readwrite');
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
      tx.objectStore(STORE).delete(id);
    });
  }

  async function clear(){
    const d = await db();
    return await new Promise((resolve, reject) => {
      const tx = d.transaction(STORE, 'readwrite');
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
      tx.objectStore(STORE).clear();
    });
  }

  return { all, put, del, clear };
})();

// ---------- Router (reuse tabs already in DOM) ----------
const Router = (() => {
  function init(){
    const hash = location.hash.replace('#','');
    if (hash && document.querySelector(`.tab[data-tab="${hash}"]`)) {
      document.querySelector(`.tab[data-tab="${hash}"]`).click();
    }
    window.addEventListener('hashchange', () => {
      const h = location.hash.replace('#','');
      document.querySelector(`.tab[data-tab="${h}"]`)?.click();
    });
  }
  return { init };
})();

// ---------- Items Feature (CRUD + search) ----------
const Items = (() => {
  const input = $('#todo-input'); // reuse existing input field
  const addBtn = $('#todo-add');
  const list = $('#todo-list');

  // Build search + bulk actions row
  const searchRow = document.createElement('div');
  searchRow.className = 'row';
  searchRow.style.marginTop = '8px';
  searchRow.innerHTML = `
    <input id="search" placeholder="Sök... (filtrerar i listan)">
    <button id="export" class="btn">Exportera</button>
    <button id="import" class="btn">Importera</button>
    <button id="clear" class="btn">Töm</button>
    <button id="share" class="btn">Dela</button>
  `;
  list.parentElement.insertBefore(searchRow, list);

  const search = $('#search');
  const btnExport = $('#export');
  const btnImport = $('#import');
  const btnClear = $('#clear');
  const btnShare = $('#share');

  let cache = []; // items cache

  function uuid(){ return (crypto.randomUUID && crypto.randomUUID()) || String(Date.now())+'-'+Math.random().toString(16).slice(2); }

  async function load(){
    cache = await idb.all();
    render();
  }

  function filtered(){
    const q = (search.value || '').toLowerCase().trim();
    if (!q) return cache;
    return cache.filter(x => x.text.toLowerCase().includes(q));
  }

  function render(){
    const rows = filtered().map(x => `
      <li data-id="${x.id}" style="display:flex;align-items:center;gap:8px;padding:6px 2px;border-bottom:1px solid var(--border)">
        <input type="checkbox" ${x.done?'checked':''} aria-label="markera som klar">
        <span class="txt" style="flex:1;${x.done?'text-decoration:line-through;opacity:.7':''}">${x.text}</span>
        <small>${fmt(x.updatedAt || x.createdAt)}</small>
        <button class="btn" data-action="edit">Redigera</button>
        <button class="remove btn" data-action="remove">Ta bort</button>
      </li>
    `).join('');
    list.innerHTML = rows || `<li style="padding:8px;opacity:.8">Inga poster ännu.</li>`;
  }

  function persistLocal(){
    // Mirror to localStorage for easy backup/restore (optional)
    localStorage.setItem('items-mirror', JSON.stringify(cache));
  }

  async function add(text){
    const item = { id: uuid(), text, done: false, createdAt: Date.now(), updatedAt: Date.now() };
    cache.push(item);
    await idb.put(item);
    persistLocal(); render();
    Toast.show('Sparat');
  }

  async function toggle(id){
    cache = cache.map(x => x.id === id ? ({...x, done: !x.done, updatedAt: Date.now()}) : x);
    const item = cache.find(x => x.id === id);
    await idb.put(item);
    persistLocal(); render();
  }

  async function remove(id){
    cache = cache.filter(x => x.id !== id);
    await idb.del(id);
    persistLocal(); render();
    Toast.show('Borttagen');
  }

  async function edit(id){
    const item = cache.find(x => x.id === id);
    const ok = await Modal.show(`
      <label>Namn</label>
      <input id="edit-text" value="${item.text}" style="width:100%;margin-top:8px">
    `);
    if (ok){
      const v = $('#edit-text').value.trim();
      if (v){
        item.text = v;
        item.updatedAt = Date.now();
        await idb.put(item);
        persistLocal(); render();
        Toast.show('Uppdaterad');
      }
    }
  }

  // Event bindings
  addBtn.addEventListener('click', async () => {
    const val = input.value.trim();
    if (!val) { Toast.show('Skriv något först'); return; }
    input.value = '';
    await add(val);
  });

  list.addEventListener('click', async (e) => {
    const li = e.target.closest('li');
    if (!li) return;
    const id = li.dataset.id;
    if (e.target.matches('input[type="checkbox"]')) return toggle(id);
    if (e.target.dataset.action === 'remove') return remove(id);
    if (e.target.dataset.action === 'edit') return edit(id);
  });

  search.addEventListener('input', render);

  // Export / Import / Share / Clear
  btnExport.addEventListener('click', () => {
    const blob = new Blob([ JSON.stringify(cache, null, 2) ], { type:'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'items-export.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  btnImport.addEventListener('click', async () => {
    const ok = await Modal.show(`<input id="file" type="file" accept="application/json">`);
    if (!ok) return;
    const f = $('#file').files[0];
    if (!f) return;
    try{
      const text = await f.text();
      const arr = JSON.parse(text);
      for (const x of arr){
        await idb.put(x);
      }
      await load();
      Toast.show('Importerade data');
    }catch(err){
      console.error(err);
      Toast.show('Import misslyckades');
    }
  });

  btnClear.addEventListener('click', async () => {
    const ok = await Modal.show(`<p>Är du säker på att du vill radera alla poster?</p>`);
    if (!ok) return;
    await idb.clear();
    cache = []; render(); persistLocal();
  });

  btnShare.addEventListener('click', async () => {
    try{
      if (navigator.share){
        await navigator.share({ title:'Mina poster', text: cache.map(x=>`• ${x.text}`).join('\n') });
      } else {
        await navigator.clipboard.writeText(cache.map(x=>`• ${x.text}`).join('\n'));
        Toast.show('Kopierat till urklipp');
      }
    }catch(err){
      // User cancelled
    }
  });

  return { load };
})();

// ---------- Network status badge ----------
const Net = (() => {
  const el = document.createElement('div');
  el.style.position = 'fixed';
  el.style.right = '10px';
  el.style.bottom = '10px';
  el.style.padding = '6px 10px';
  el.style.border = '1px solid var(--border)';
  el.style.borderRadius = '10px';
  el.style.background = 'var(--card)';
  el.style.color = 'var(--muted)';
  el.style.zIndex = '1000';
  document.body.appendChild(el);

  function update(){
    el.textContent = navigator.onLine ? 'Online' : 'Offline';
    el.style.opacity = navigator.onLine ? '0.8' : '1';
  }
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();
  return {};
})();

// ---------- Init ----------
window.addEventListener('DOMContentLoaded', async () => {
  Router.init();
  await Items.load();
});




// ---------- Sound Profiles ----------
const Sound = (() => {
  let ctx = null;
  function ensureCtx(){
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    return ctx;
  }

  function whistle(){ // quick up-chirp then down-chirp
    const c = ensureCtx();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'square';
    o.connect(g); g.connect(c.destination);
    const now = c.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.25, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.40);
    o.frequency.setValueAtTime(1800, now);
    o.frequency.exponentialRampToValueAtTime(2300, now + 0.18);
    o.frequency.exponentialRampToValueAtTime(1400, now + 0.40);
    o.start();
    o.stop(now + 0.42);
  }

  function ding(){ // gentle bell-like pling
    const c = ensureCtx();
    const o1 = c.createOscillator();
    const o2 = c.createOscillator();
    const g = c.createGain();
    o1.type = 'sine'; o2.type = 'sine';
    o1.frequency.value = 880; // A5
    o2.frequency.value = 1320; // E6 partial
    o1.connect(g); o2.connect(g); g.connect(c.destination);
    const now = c.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.2, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    o1.start(); o2.start();
    o1.stop(now + 0.62); o2.stop(now + 0.62);
  }

  function play(kind){
    const profile = kind || localStorage.getItem('timer-sound') || 'whistle';
    if (profile === 'silent') return;
    if (profile === 'ding') return ding();
    return whistle();
  }

  function setProfile(p){ localStorage.setItem('timer-sound', p); }
  function getProfile(){ return localStorage.getItem('timer-sound') || 'whistle'; }

  return { play, setProfile, getProfile };
})();

// ---------- Timer Feature (Total + Interval) ----------
const Timer = (() => {
  const elTotal = document.getElementById('timer-total');
  const elInterval = document.getElementById('timer-interval');
  const btnStart = document.getElementById('timer-start');
  const btnPause = document.getElementById('timer-pause');
  const btnReset = document.getElementById('timer-reset');
  const display = document.getElementById('timer-display');
  const progTotal = document.getElementById('timer-progress-total');
  const progInterval = document.getElementById('timer-progress-interval');
  const info = document.getElementById('timer-info');

  let total = 0;          // total seconds
  let leftTotal = 0;
  let intervalSec = 0;
  let leftInterval = 0;
  let running = false;
  let rafId = null;
  let tStart = 0;         // performance time when (re)started
  let nextIntervalAt = 0; // perf timestamp for next interval alarm
  let endAt = 0;          // perf timestamp for end
  let wakeSentinel = null;

  // WebAudio beep (works on iOS after user gesture)
  let audioCtx = null;
  function beep(duration=200, freq=880, type='sine'){
    try{
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type; o.frequency.value = freq;
      o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0.001, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.3, audioCtx.currentTime + 0.02);
      o.start();
      setTimeout(()=>{ g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.02); o.stop(); }, duration);
    }catch(e){}
  }

  function intervalSignal(){
    try{ if (navigator.vibrate) navigator.vibrate([140,80,140]); }catch(e){}
    Sound.play('interval');
    flash(3);
  }catch(e){}
    beep(160, 740);
    setTimeout(()=>beep(180, 880), 190);
    flash(3);
  }

  function finalSignal(){
    try{ if (navigator.vibrate) navigator.vibrate([220,120,220,120,300]); }catch(e){}
    Sound.play('final');
    flash(6);
    Toast.show('Passet är klart!');
  }catch(e){}
    beep(250, 700); setTimeout(()=>beep(250, 880), 280); setTimeout(()=>beep(350, 1020), 580);
    flash(6);
    Toast.show('Passet är klart!');
  }

  async function requestWakeLock(){
    try{ if ('wakeLock' in navigator){ wakeSentinel = await navigator.wakeLock.request('screen'); } }catch(e){}
  }
  async function releaseWakeLock(){
    try{ await wakeSentinel?.release(); wakeSentinel = null; }catch(e){}
  }

  function fmt(s){
    s = Math.max(0, Math.round(s));
    const m = Math.floor(s/60), r = s%60;
    return `${m<10?'0':''}${m}:${r<10?'0':''}${r}`;
  }

  let doneIntervals = 0, totalIntervals = 0;

  function tick(){
    const now = performance.now();
    const msLeftTotal = Math.max(0, endAt - now);
    leftTotal = msLeftTotal/1000;

    // next interval
    let msLeftInterval = Math.max(0, nextIntervalAt - now);
    leftInterval = msLeftInterval/1000;

    // update UI
    display.textContent = fmt(leftTotal);
    progTotal.value = total ? (1 - (leftTotal/total)) : 0;
    progInterval.value = intervalSec ? (1 - (leftInterval/intervalSec)) : 0;
    const secsNext = Math.max(0, Math.ceil(leftInterval));
    info.textContent = `Intervall ${doneIntervals}/${totalIntervals} — Nästa signal om ${secsNext}s`;

    if (msLeftTotal <= 0){
      stop(true);
      finalSignal();
      return;
    }

    if (msLeftInterval <= 0){
      doneIntervals++;
      intervalSignal();
      // schedule next
      nextIntervalAt += intervalSec*1000;
      if (nextIntervalAt > endAt) nextIntervalAt = endAt;
    }

    rafId = requestAnimationFrame(tick);
  }

  function start(){
    if (running) return;
    total = Math.max(1, parseInt(elTotal.value || '0', 10)) * 60; // convert minutes to seconds
    intervalSec = Math.max(5, parseInt(elInterval.value || '0', 10));
    if (!total || !intervalSec || intervalSec > total){
      Toast.show('Ange giltig total tid och intervall (intervall ≤ total).');
      return;
    }

    // Persist user choices
    localStorage.setItem('timer-total', total);
    localStorage.setItem('timer-interval', intervalSec);

    tStart = performance.now();
    endAt = tStart + total*1000;

    // determine nextIntervalAt so we signal at each N seconds from tStart
    nextIntervalAt = tStart + intervalSec*1000;
    doneIntervals = 0;
    totalIntervals = Math.floor(total / intervalSec);

    running = true;
    btnStart.disabled = true;
    btnPause.disabled = false;
    btnReset.disabled = false;
    requestWakeLock();
    rafId = requestAnimationFrame(tick);
  }

  function pause(){
    if (!running) return;
    running = false;
    cancelAnimationFrame(rafId);
    rafId = null;
    const now = performance.now();
    // store remaining times
    const remainTotal = Math.max(0, endAt - now);
    const remainInterval = Math.max(0, nextIntervalAt - now);
    // reset anchors to resume
    tStart = now;
    endAt = now + remainTotal;
    nextIntervalAt = now + remainInterval;
    btnStart.disabled = false;
    btnPause.disabled = true;
    releaseWakeLock();
  }

  function stop(final=false){
    running = false;
    cancelAnimationFrame(rafId);
    rafId = null;
    btnStart.disabled = false;
    btnPause.disabled = true;
    releaseWakeLock();
    if (final){
      display.textContent = '00:00';
      progTotal.value = 1;
      progInterval.value = 1;
      info.textContent = `Intervall ${totalIntervals}/${totalIntervals} — Klart`;
    }
  }

  function reset(){
    running = false;
    cancelAnimationFrame(rafId);
    rafId = null;
    btnStart.disabled = false;
    btnPause.disabled = true;
    display.textContent = '00:00';
    progTotal.value = 0;
    progInterval.value = 0;
    info.textContent = `Intervall 0/0 — Nästa signal om 00s`;
    releaseWakeLock();
  }

  function flash(blinks=4){
    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.background = 'white';
    overlay.style.opacity = '0';
    overlay.style.pointerEvents = 'none';
    overlay.style.transition = 'opacity .1s';
    overlay.style.zIndex = '2000';
    document.body.appendChild(overlay);
    let n = 0;
    const interval = setInterval(()=>{
      overlay.style.opacity = (overlay.style.opacity === '0' ? '0.9' : '0');
      if (++n > blinks){ clearInterval(interval); overlay.remove(); }
    }, 120);
  }

  // Defaults
  const elSound = document.getElementById('timer-sound');
  elSound.value = Sound.getProfile();
  elSound.addEventListener('change', (e)=> Sound.setProfile(e.target.value));
  const savedTotal = localStorage.getItem('timer-total');
  const savedInterval = localStorage.getItem('timer-interval');
  if (savedTotal) elTotal.value = Math.round(savedTotal/60); else elTotal.value = 5;
  if (savedInterval) elInterval.value = savedInterval; else elInterval.value = 30;

  // Bind
  btnStart.addEventListener('click', start);
  btnPause.addEventListener('click', pause);
  btnReset.addEventListener('click', reset);

  // Init UI
  reset();

  return {};
})();
