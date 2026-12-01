/* jimchat 2 - deel 1: basis, avatars, inloggen, setup */
var SUPABASE_URL = 'https://azzhruqhvmxqwsyatlju.supabase.co';
var SUPABASE_KEY = 'sb_publishable_6o-6hZbA_1eFbuEPdSPisA_4duD6tlQ';
var USER_DOMAIN = '@jimchat.app';
var CHAT_BUCKET = 'chat';
var LOGO = document.querySelector('link[rel=icon]').href;
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ic(n, small) { return '<svg class="i' + (small ? ' s' : '') + '"><use href="#' + n + '"/></svg>'; }
function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function now() { return Date.now(); }
function until(t) { return t && new Date(t).getTime() > now(); }
function forever(t) { return t && new Date(t).getFullYear() > 9000; }
function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }

var sb = null, me = null, started = false, authMode = 'login', HAS_USERNAME = false, HAS_AVATAR = false;
var profiles = {}, chats = [], members = {}, msgs = {}, more = {}, unread = {}, cur = null, tab = 'chats', chatFilter = 'all';
var online = new Set(), typing = {}, live = null, dbch = null, replyTo = null, editId = null, lastTyping = 0;

/* ---------- avatars ---------- */
var AVS = [
  ['#ff6b4a', '<circle cx="50" cy="40" r="18" fill="#ffd6c9"/><path d="M18 100a32 32 0 0 1 64 0z" fill="#ffd6c9"/>'],
  ['#2f5bd3', '<rect x="25" y="25" width="50" height="50" rx="12" fill="#9db6ff" transform="rotate(45 50 50)"/>'],
  ['#1f8a4c', '<path d="M0 70q25-30 50 0t50 0v30H0z" fill="#9fe0b8"/><circle cx="70" cy="30" r="12" fill="#fff3b0"/>'],
  ['#6b3fc4', '<circle cx="35" cy="45" r="18" fill="#d7c6ff"/><circle cx="65" cy="55" r="18" fill="#fff" fill-opacity=".6"/>'],
  ['#e5b800', '<path d="M50 15l10 25 27 2-21 17 7 26-23-15-23 15 7-26-21-17 27-2z" fill="#fff8d6"/>'],
  ['#c2307a', '<path d="M20 30h60M20 50h60M20 70h60" stroke="#ffc9e3" stroke-width="10" stroke-linecap="round"/>'],
  ['#0f7c8a', '<circle cx="50" cy="50" r="28" fill="none" stroke="#bff0f5" stroke-width="10"/><circle cx="50" cy="50" r="8" fill="#bff0f5"/>'],
  ['#3a3a40', '<path d="M30 35h12v30H30zM58 35h12v30H58z" fill="#fff"/>'],
  ['#d97a00', '<path d="M50 20l30 60H20z" fill="#ffe0b5"/>'],
  ['#d30f0f', '<path d="M50 78S22 60 22 40a14 14 0 0 1 28-6 14 14 0 0 1 28 6c0 20-28 38-28 38z" fill="#ffd0d0"/>'],
  ['#ff8fb1', '<circle cx="38" cy="44" r="6" fill="#000"/><circle cx="62" cy="44" r="6" fill="#000"/><path d="M36 62q14 12 28 0" stroke="#000" stroke-width="5" fill="none" stroke-linecap="round"/>'],
  ['#9a9aa1', '<path d="M15 60l20-20 15 15 15-25 20 30v30H15z" fill="#e6e6ea"/>']
];
function avArt(a) { var m = /^p(\d+)$/.exec(a || ''), v = m && AVS[+m[1]]; return v ? '<svg class="art" viewBox="0 0 100 100" style="background:' + v[0] + '">' + v[1] + '</svg>' : ''; }
function avatarOfVal(a, letter, size, dot) {
  var inner = '';
  if (a && /^(data:image|https:)/.test(a)) inner = '<img alt="" src="' + esc(a) + '">';
  else if (a && avArt(a)) inner = avArt(a);
  else inner = esc((letter || '?').charAt(0).toUpperCase());
  return '<span class="av a' + (size || 48) + '">' + inner + (dot ? '<i class="dot"></i>' : '') + '</span>';
}
function avatar(uid, size, dot) { var p = profiles[uid] || {}; return avatarOfVal(p.avatar, nameOf(uid), size, dot && online.has(uid)); }
function groupAv(c, size) { return '<span class="av a' + (size || 48) + '">' + (c.photo ? '<img alt="" src="' + esc(c.photo) + '">' : ic('users')) + '</span>'; }

/* ---------- namen en tijd ---------- */
function nameOf(id) { var p = profiles[id]; if (!p) return 'Onbekend'; if (p.name) return p.name; var e = p.username || (p.email || '').split('@')[0]; return e ? e.charAt(0).toUpperCase() + e.slice(1) : 'Onbekend'; }
function handleOf(id) { var p = profiles[id] || {}, e = p.email || ''; if (p.username) return '@' + p.username; if (e.slice(-USER_DOMAIN.length) === USER_DOMAIN) return '@' + e.slice(0, -USER_DOMAIN.length); return e; }
function fmtTime(t) { return new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }); }
function sameDay(a, b) { return a.toDateString() === b.toDateString(); }
function fmtList(t) {
  if (!t) return ''; var d = new Date(t), n = new Date(); if (sameDay(d, n)) return fmtTime(t);
  var y = new Date(n); y.setDate(n.getDate() - 1); if (sameDay(d, y)) return 'Gisteren';
  if (n - d < 6 * 864e5) return d.toLocaleDateString('nl-NL', { weekday: 'short' });
  return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
}
function fmtDay(t) { var d = new Date(t), n = new Date(); if (sameDay(d, n)) return 'Vandaag'; var y = new Date(n); y.setDate(n.getDate() - 1); if (sameDay(d, y)) return 'Gisteren'; return d.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' }); }
function fmtUntil(t) { if (forever(t)) return 'voor altijd'; var d = new Date(t); return 'tot ' + (sameDay(d, new Date()) ? '' : d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }) + ' ') + fmtTime(t); }
function fmtDur(s) { s = Math.max(0, Math.round(s)); var m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); }
function fmtDurLong(s) { s = Math.round(s); if (s < 60) return s + ' sec'; var m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' uur ' + (m % 60) + ' min'; }
function fsize(b) { return b < 1024 ? b + ' B' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(1).replace('.', ',') + ' MB'; }
function linkify(s) { return esc(s).replace(/(https?:\/\/[^\s<]+[^\s<.,!?)])/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'); }
function clean(s) { s = String(s || ''); var i = 0; while (i < s.length && s.charCodeAt(i) >= 8592 && !(s.charCodeAt(i) >= 12288 && s.charCodeAt(i) < 55296)) i++; return i ? s.slice(i).replace(/^\s+/, '') : s; }
function vertaal(m) {
  m = String(m || '');
  if (/failed to fetch|network|load failed/i.test(m)) return 'Geen verbinding. Check je internet of zet je adblocker uit voor deze site.';
  if (/invalid login/i.test(m)) return 'Deze gebruikersnaam en dit wachtwoord horen niet bij elkaar.';
  if (/already registered|already been registered/i.test(m)) return 'Deze gebruikersnaam is al bezet. Kies een andere of log in.';
  if (/at least 6|password should/i.test(m)) return 'Kies een wachtwoord van minstens 6 tekens.';
  if (/rate limit/i.test(m)) return 'Te veel pogingen. Wacht even en probeer het opnieuw.';
  if (/not confirmed/i.test(m)) return 'Je e-mailadres is nog niet bevestigd.';
  if (/row-level security|violates|security/i.test(m)) return 'Dat mag niet, je hebt hier geen rechten voor.';
  return 'Er ging iets mis. Probeer het opnieuw.';
}

/* ---------- toast, menu, modals ---------- */
function toast(t, action, fn) {
  var d = h('div', 'toast', '<span>' + esc(t) + '</span>'); if (action) { var b = h('button', '', esc(action)); b.onclick = function () { d.remove(); fn(); }; d.appendChild(b); }
  $('toasts').appendChild(d); setTimeout(function () { d.remove(); }, action ? 6000 : 3200);
}
function closePop() { document.querySelectorAll('.pop').forEach(function (p) { p.remove(); }); }
function popMenu(anchor, items) {
  closePop(); var p = h('div', 'pop');
  items.forEach(function (it) {
    if (!it) return; if (it === '-') { p.appendChild(document.createElement('hr')); return; }
    var b = h('button', it.bad ? 'bad' : '', (it.ic ? ic(it.ic) : '') + '<span>' + esc(it.t) + '</span>');
    b.onclick = function () { closePop(); it.fn(); }; p.appendChild(b);
  });
  document.body.appendChild(p);
  var r = anchor.getBoundingClientRect(), pr = p.getBoundingClientRect();
  var x = Math.min(r.left, innerWidth - pr.width - 8), y = r.bottom + 8;
  if (y + pr.height > innerHeight - 8) y = Math.max(8, r.top - pr.height - 8);
  p.style.left = Math.max(8, x) + 'px'; p.style.top = y + 'px';
  setTimeout(function () { document.addEventListener('mousedown', function off(e) { if (!p.contains(e.target)) { p.remove(); document.removeEventListener('mousedown', off); } }); }, 0);
}
function modal(html, init) {
  var ov = h('div', 'ov'), m = h('div', 'modal', html); ov.appendChild(m); document.body.appendChild(ov);
  function close() { ov.remove(); document.removeEventListener('keydown', key); }
  function key(e) { if (e.key === 'Escape') close(); }
  document.addEventListener('keydown', key);
  ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
  m.querySelectorAll('[data-close]').forEach(function (b) { b.onclick = close; });
  if (init) init(m, close);
  return { el: m, close: close };
}
function confirmBox(title, text, ok, bad) {
  return new Promise(function (res) {
    modal('<h2>' + esc(title) + '</h2><p>' + esc(text) + '</p><div class="foot"><button class="btng" data-x>Annuleren</button><button class="' + (bad ? 'btng bad' : 'btnw') + '" data-ok>' + esc(ok) + '</button></div>', function (m, close) {
      m.querySelector('[data-x]').onclick = function () { close(); res(false); };
      m.querySelector('[data-ok]').onclick = function () { close(); res(true); };
      setTimeout(function () { m.querySelector('[data-ok]').focus(); }, 30);
    });
  });
}
function promptBox(title, label, value, ok, type) {
  return new Promise(function (res) {
    modal('<h2>' + esc(title) + '</h2><div><label class="lbl">' + esc(label) + '</label><input class="inp" data-v type="' + (type || 'text') + '" maxlength="60"></div><div class="foot"><button class="btng" data-x>Annuleren</button><button class="btnw" data-ok>' + esc(ok) + '</button></div>', function (m, close) {
      var i = m.querySelector('[data-v]'); i.value = value || '';
      m.querySelector('[data-x]').onclick = function () { close(); res(null); };
      function done() { close(); res(i.value); }
      m.querySelector('[data-ok]').onclick = done; i.onkeydown = function (e) { if (e.key === 'Enter') done(); };
      setTimeout(function () { i.focus(); i.select(); }, 30);
    });
  });
}
function pickFile(accept) { return new Promise(function (res) { var i = document.createElement('input'); i.type = 'file'; i.accept = accept || ''; i.onchange = function () { res(i.files[0] || null); }; i.click(); }); }
function squareImage(file, size) {
  return new Promise(function (res, rej) {
    var im = new Image(), u = URL.createObjectURL(file);
    im.onload = function () { var s = Math.min(im.width, im.height), c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, size, size); URL.revokeObjectURL(u); c.toBlob(function (b) { b ? res({ blob: b, url: c.toDataURL('image/jpeg', .82) }) : rej(); }, 'image/jpeg', .85); };
    im.onerror = rej; im.src = u;
  });
}

/* ---------- opstarten ---------- */
function init() {
  if (!window.supabase) { $('boot').innerHTML = '<div class="state"><div class="ico">' + ic('info') + '</div><h3>jimchat kan nu niet laden</h3><p>We kunnen de server niet bereiken. Check je internet en probeer het opnieuw.</p><button class="btnw" onclick="location.reload()">' + ic('restore') + 'Probeer opnieuw</button></div>'; return; }
  sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  sb.auth.onAuthStateChange(function (ev, session) { setTimeout(function () { onSession(session); }, 0); });
}
function onSession(session) {
  var u = session && session.user ? session.user : null;
  if (started && (u && u.id) === (me && me.id)) { if (u) me = u; return; }
  started = true; me = u; var b = $('boot'); if (b) b.remove();
  if (!u) { stopLive(); chats = []; members = {}; msgs = {}; cur = null; $('app').classList.add('hidden'); $('setup').classList.add('hidden'); $('auth').classList.remove('hidden'); $('aPass').value = ''; return; }
  $('auth').classList.add('hidden');
  boot();
}

/* ---------- inloggen ---------- */
function setMsg(t, ok) { $('aMsg').textContent = t || ''; $('aMsg').className = 'msg' + (ok ? ' ok' : ''); }
$('authSeg').addEventListener('click', function (e) {
  var b = e.target.closest('[data-m]'); if (!b) return; authMode = b.dataset.m;
  [].forEach.call($('authSeg').children, function (x) { x.classList.toggle('on', x === b); });
  $('aUserL').textContent = authMode === 'register' ? 'Kies een gebruikersnaam' : 'Gebruikersnaam of e-mailadres';
  $('aSubmit').textContent = authMode === 'register' ? 'Maak mijn account' : 'Inloggen';
  $('aPass').autocomplete = authMode === 'register' ? 'new-password' : 'current-password'; setMsg('');
});
$('authForm').onsubmit = async function (e) {
  e.preventDefault(); if (!sb) return;
  var login = $('aUser').value.trim().toLowerCase(), password = $('aPass').value;
  if (authMode === 'register' && !/^[a-z0-9_.]{3,20}$/.test(login)) return setMsg('Een gebruikersnaam heeft 3 tot 20 tekens: kleine letters, cijfers, een punt of _.');
  if (authMode === 'login' && !login) return setMsg('Vul je gebruikersnaam of e-mailadres in.');
  if (password.length < 6) return setMsg('Kies een wachtwoord van minstens 6 tekens.');
  var email = login.indexOf('@') >= 0 ? login : login + USER_DOMAIN;
  $('aSubmit').disabled = true; setMsg('');
  var r;
  try { r = authMode === 'login' ? await sb.auth.signInWithPassword({ email: email, password: password }) : await sb.auth.signUp({ email: email, password: password, options: { data: { username: login, name: login } } }); }
  catch (err) { r = { error: { message: String(err && err.message || err) } }; }
  $('aSubmit').disabled = false;
  if (r.error) return setMsg(vertaal(r.error.message));
  if (authMode === 'register' && !r.data.session) setMsg('Je account is gemaakt. Log nu in met je gebruikersnaam.', true);
};

/* ---------- profiel ---------- */
async function ensureProfile() {
  var r = await sb.from('profiles').select('*').eq('id', me.id).maybeSingle();
  var md = me.user_metadata || {};
  if (r.data) { profiles[me.id] = r.data; }
  else {
    var p = { id: me.id, email: (me.email || '').toLowerCase(), name: md.name || null }; if (md.username) p.username = md.username;
    await sb.from('profiles').upsert(p); profiles[me.id] = p;
  }
  var pr = profiles[me.id];
  if ('username' in pr) HAS_USERNAME = true;
  if ('avatar' in pr) HAS_AVATAR = true;
  if (!pr.avatar && md.avatar) pr.avatar = md.avatar;
}
async function saveProfile(patch) {
  var p = profiles[me.id], dbp = {}, meta = {};
  if ('name' in patch) { dbp.name = patch.name; meta.name = patch.name; }
  if ('username' in patch && HAS_USERNAME) dbp.username = patch.username;
  if ('avatar' in patch) { if (HAS_AVATAR) dbp.avatar = patch.avatar; else meta.avatar = patch.avatar; }
  if (Object.keys(dbp).length) { var r = await sb.from('profiles').update(dbp).eq('id', me.id); if (r.error) { toast('Opslaan lukte niet. ' + vertaal(r.error.message)); return false; } }
  if (Object.keys(meta).length) sb.auth.updateUser({ data: meta });
  Object.assign(p, patch); return true;
}

/* ---------- setup na inloggen ---------- */
var setupState = null;
function needsSetup() { var p = profiles[me.id] || {}; return !ls('jimchat-setup-' + me.id) && !p.avatar; }
function startSetup(onDone) {
  var p = profiles[me.id] || {};
  setupState = { step: 1, avatar: p.avatar || 'p' + (Math.abs(hash(me.id)) % AVS.length), name: p.name || '', username: (handleOf(me.id).charAt(0) === '@' ? handleOf(me.id).slice(1) : ''), fixedUser: handleOf(me.id).charAt(0) === '@', done: onDone };
  $('app').classList.add('hidden'); $('setup').classList.remove('hidden'); renderSetup();
}
function hash(s) { var x = 0; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x; }
function stepsBar(n) { return '<div class="steps">' + [1, 2, 3].map(function (i) { return '<i class="' + (i <= n ? 'on' : '') + '"></i>'; }).join('') + '</div><span class="k">Stap ' + n + ' van 3</span>'; }
function renderSetup() {
  var s = setupState, c = $('setupCard');
  if (s.step === 1) {
    c.innerHTML = stepsBar(1) + '<img class="logo" alt="" src="' + LOGO + '"><h1>Welkom bij jimchat</h1><p>Je bent ingelogd. Nog twee dingen regelen en dan kun je chatten.</p>' +
      '<div class="feat"><div>' + ic('cmt') + 'Chat met vrienden en in groepen</div><div>' + ic('phone') + 'Bel en videobel</div><div>' + ic('files') + 'Stuur je jf.office bestanden</div></div>' +
      '<div class="row2"><button class="btnw" data-go="2">Begin</button></div>';
  } else if (s.step === 2) {
    c.innerHTML = stepsBar(2) + '<h2>Kies je avatar</h2><p>Zo zien anderen je in jimchat. Je kunt hem later altijd veranderen.</p>' +
      '<div class="agrid">' + AVS.map(function (a, i) { return '<button class="' + (s.avatar === 'p' + i ? 'sel' : '') + '" data-av="p' + i + '" title="Avatar ' + (i + 1) + '">' + avatarOfVal('p' + i, '', 56) + '</button>'; }).join('') + '</div>' +
      (/^data:/.test(s.avatar) ? '<div class="prev">' + avatarOfVal(s.avatar, '', 64) + '<div><b>Je eigen foto</b><small>Deze gebruik je nu</small></div></div>' : '') +
      '<button class="upl" data-up>' + ic('cam') + 'Of gebruik je eigen foto</button>' +
      '<div class="row2"><button class="btnw" data-go="3">Volgende</button><button class="btng" data-go="1">Terug</button></div>';
  } else {
    c.innerHTML = stepsBar(3) + '<h2>Hoe heet je?</h2><p>Je naam zien vrienden in hun chats. Met je gebruikersnaam kunnen ze je vinden.</p>' +
      '<div><label class="lbl" for="suName">Je naam</label><input class="inp" id="suName" maxlength="40" placeholder="Bijvoorbeeld Jim van Os"></div>' +
      '<div><label class="lbl" for="suUser">Gebruikersnaam</label><div class="ufield"><span>@</span><input id="suUser" maxlength="20" autocapitalize="none" spellcheck="false"' + (s.fixedUser ? ' readonly' : '') + '></div></div>' +
      '<div class="ucheck" id="suCheck"></div>' +
      '<div class="prev" id="suPrev"></div>' +
      '<div class="row2"><button class="btnw" id="suDone">Klaar, naar mijn chats</button><button class="btng" data-go="2">Terug</button></div>';
    $('suName').value = s.name; $('suUser').value = s.username;
    var t = null;
    function prev() { $('suPrev').innerHTML = avatarOfVal(s.avatar, s.name || s.username, 48) + '<div><b>' + esc(s.name || 'Je naam') + '</b><small>@' + esc(s.username || 'gebruikersnaam') + '</small></div>'; }
    $('suName').oninput = function () { s.name = $('suName').value; prev(); };
    $('suUser').oninput = function () { s.username = $('suUser').value.toLowerCase().replace(/[^a-z0-9_.]/g, ''); $('suUser').value = s.username; prev(); clearTimeout(t); t = setTimeout(checkUser, 300); };
    prev(); if (s.fixedUser) $('suCheck').innerHTML = ic('lock', 1) + 'Hiermee log je ook in, dus die blijft hetzelfde.'; else checkUser();
    $('suDone').onclick = finishSetup;
    setTimeout(function () { $('suName').focus(); }, 30);
  }
}
async function checkUser() {
  var s = setupState, el = $('suCheck'); if (!el || s.fixedUser) return true;
  if (!/^[a-z0-9_.]{3,20}$/.test(s.username)) { el.className = 'ucheck bad'; el.innerHTML = ic('info', 1) + '3 tot 20 tekens: kleine letters, cijfers, een punt of _'; return false; }
  if (!HAS_USERNAME) { el.className = 'ucheck'; el.innerHTML = ''; return true; }
  var r = await sb.from('profiles').select('id').eq('username', s.username).neq('id', me.id).limit(1);
  var free = !(r.data && r.data.length);
  el.className = 'ucheck ' + (free ? 'ok' : 'bad'); el.innerHTML = ic(free ? 'check' : 'x', 1) + '@' + esc(s.username) + (free ? ' is nog vrij' : ' is al bezet');
  return free;
}
$('setupCard').addEventListener('click', async function (e) {
  var s = setupState; if (!s) return;
  var g = e.target.closest('[data-go]'); if (g) { s.step = +g.dataset.go; renderSetup(); return; }
  var a = e.target.closest('[data-av]'); if (a) { s.avatar = a.dataset.av; renderSetup(); return; }
  if (e.target.closest('[data-up]')) { var f = await pickFile('image/*'); if (!f) return; try { s.avatar = (await squareImage(f, 128)).url; renderSetup(); } catch (x) { toast('Deze foto kan jimchat niet lezen. Kies een andere.'); } }
});
async function finishSetup() {
  var s = setupState; s.name = s.name.trim();
  if (!s.name) { $('suName').focus(); return toast('Vul je naam in'); }
  if (!(await checkUser())) return toast('Kies een andere gebruikersnaam');
  $('suDone').disabled = true;
  var patch = { name: s.name.slice(0, 40), avatar: s.avatar }; if (!s.fixedUser && HAS_USERNAME) patch.username = s.username;
  var ok = await saveProfile(patch);
  $('suDone').disabled = false; if (!ok) return;
  ls('jimchat-setup-' + me.id, '1');
  $('setup').classList.add('hidden'); var d = s.done; setupState = null; d();
}
