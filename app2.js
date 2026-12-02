/* jimchat 2 - deel 2: lijsten, tabs, chat, berichten */
function chat(id) { return chats.find(function (c) { return c.id === id; }); }
function myRow(id) { return (members[id] || []).find(function (m) { return m.user_id === me.id; }); }
function others(id) { return (members[id] || []).filter(function (m) { return m.user_id !== me.id; }); }
function isAdmin(id) { var r = myRow(id); return !!r && r.role === 'admin' && !until(r.banned_until); }
function titleOf(c) { if (c.is_group) return c.name || 'Groep'; var o = others(c.id)[0]; return o ? nameOf(o.user_id) : 'Alleen jij'; }
function avOf(c, size, dot) { if (c.is_group) return groupAv(c, size); var o = others(c.id)[0]; return o ? avatar(o.user_id, size, dot) : avatar(me.id, size); }

async function boot() {
  await ensureProfile();
  if (needsSetup()) { startSetup(showApp); return; }
  showApp();
}
async function showApp() {
  $('app').classList.remove('hidden'); renderMe();
  setTab(ls('jimchat-tab') || 'chats', true);
  $('chatList').innerHTML = skel(5); $('groupList').innerHTML = skel(3);
  await loadChats(); startLive();
  var last = ls('jimchat-last'); if (last && chat(last) && innerWidth > 860) openChat(last);
}
function skel(n) { var s = ''; for (var i = 0; i < n; i++) s += '<div class="sk"></div>'; return s; }
function stateHTML(icn, title, text, btn) { return '<div class="state"><div class="ico">' + ic(icn) + '</div><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + (btn || '') + '</div>'; }
async function fetchProfiles(ids) {
  ids = Array.from(new Set(ids)).filter(function (id) { return id && !profiles[id]; }); if (!ids.length) return;
  var r = await sb.from('profiles').select('*').in('id', ids);
  (r.data || []).forEach(function (p) { profiles[p.id] = p; });
}
var loadErr = false;
async function loadChats() {
  var r0 = await sb.from('chat_members').select('*').eq('user_id', me.id);
  if (r0.error) { loadErr = true; var err = stateHTML('info', 'Je chats laden niet', 'Check je internet en probeer het opnieuw. Er is niks kwijt.', '<button class="btnw" data-retry>' + ic('restore') + 'Probeer opnieuw</button>'); $('chatList').innerHTML = err; $('groupList').innerHTML = err; return; }
  loadErr = false;
  var mine = r0.data || [], ids = mine.map(function (m) { return m.chat_id; });
  if (!ids.length) { chats = []; members = {}; renderLists(); return; }
  var res = await Promise.all([sb.from('chats').select('*').in('id', ids), sb.from('chat_members').select('*').in('chat_id', ids), sb.rpc('chat_unread')]);
  chats = res[0].data || []; members = {};
  (res[1].data || []).forEach(function (r) { (members[r.chat_id] = members[r.chat_id] || []).push(r); });
  mine.forEach(function (r) { var l = members[r.chat_id] = members[r.chat_id] || []; if (!l.some(function (x) { return x.user_id === me.id; })) l.push(r); });
  unread = {}; (res[2].data || []).forEach(function (r) { unread[r.chat_id] = +r.n; });
  await fetchProfiles((res[1].data || []).map(function (r) { return r.user_id; }).concat(chats.map(function (c) { return c.last_user; })));
  renderLists();
  if (cur && !chat(cur)) closeChat();
}
document.addEventListener('click', function (e) { if (e.target.closest('[data-retry]')) { $('chatList').innerHTML = skel(5); loadChats(); } });
var reloadT = null;
function reloadSoon() { clearTimeout(reloadT); reloadT = setTimeout(async function () { await loadChats(); if (cur) { renderHeader(); renderCompose(); renderInfoIfOpen(); checkBan(); } }, 250); }

/* ---------- tabs ---------- */
function setTab(t, first) {
  tab = t; ls('jimchat-tab', t);
  ['chats', 'calls', 'groups', 'files', 'settings'].forEach(function (k) { $('p-' + k).classList.toggle('hidden', k !== t); });
  [].forEach.call($('tabs').children, function (b) { b.classList.toggle('on', b.dataset.t === t); });
  if (!first) { if (innerWidth <= 860) { document.body.classList.remove('inchat'); } }
  if (t === 'calls') loadCalls();
  if (t === 'files') loadFiles();
  if (t === 'settings') renderSettings();
}
$('tabs').addEventListener('click', function (e) { var b = e.target.closest('[data-t]'); if (b) setTab(b.dataset.t); });
$('logoBtn').onclick = function () { setTab('chats'); };
$('meBtn').onclick = function () { setTab('settings'); };
function renderMe() { $('meBtn').innerHTML = avatar(me.id, 48); $('meBtn').title = nameOf(me.id); }
function renderBadges() {
  var all = 0, grp = 0;
  Object.keys(unread).forEach(function (k) { var c = chat(k); if (!c) return; all += unread[k]; if (c.is_group) grp += unread[k]; });
  setBadge('chats', all); setBadge('groups', grp);
  document.title = (all ? '(' + all + ') ' : '') + 'jimchat'; favBadge(all);
}
function setBadge(t, n) { var b = $('tabs').querySelector('[data-t=' + t + ']'), i = b.querySelector('i'); if (!n) { if (i) i.remove(); return; } if (!i) { i = document.createElement('i'); b.appendChild(i); } i.textContent = n > 99 ? '99+' : n; }
var favBase = null, favLast = -1;
function favBadge(n) {
  if (n === favLast) return; favLast = n; var link = document.querySelector('link[rel=icon]'); if (!link) return;
  if (!favBase) favBase = link.href; if (!n) { link.href = favBase; return; }
  var im = new Image(); im.onload = function () { var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'); x.drawImage(im, 0, 0, 64, 64); x.fillStyle = '#fff'; x.beginPath(); x.arc(48, 16, 15, 0, 7); x.fill(); x.fillStyle = '#000'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n > 9 ? '9+' : String(n), 48, 17); link.href = c.toDataURL('image/png'); }; im.src = favBase;
}

/* ---------- chatlijst ---------- */
function preview(c) {
  var tp = typingIn(c.id); if (tp) return '<span class="typ">' + esc(tp) + '</span>';
  if (!c.last_text) return '<span>' + (c.is_group ? 'Groep gemaakt' : 'Nog geen berichten') + '</span>';
  var who = c.last_user === me.id ? 'Jij: ' : (c.is_group && c.last_user && profiles[c.last_user] ? nameOf(c.last_user) + ': ' : '');
  return '<span>' + esc(who + clean(c.last_text).replace(/\s+/g, ' ')) + '</span>';
}
function chatItem(c) {
  var r = myRow(c.id), n = unread[c.id] || 0, ban = r && until(r.banned_until), mute = r && until(r.muted_until);
  return '<button class="it' + (c.id === cur ? ' on' : '') + (n ? ' un' : '') + '" data-c="' + c.id + '">' + avOf(c, 48, true) +
    '<div class="m"><b>' + esc(titleOf(c)) + '</b><div class="p">' + preview(c) + '</div></div><div class="r"><small>' + fmtList(c.last_at) + '</small>' +
    (ban ? '<span class="tag bad">Verbannen</span>' : mute ? '<span class="tag">Geblokkeerd</span>' : '') + (n ? '<span class="bd">' + (n > 99 ? '99+' : n) + '</span>' : '') + '</div></button>';
}
function sorted() { return chats.slice().sort(function (a, b) { return String(b.last_at || b.created_at).localeCompare(String(a.last_at || a.created_at)); }); }
function renderLists() { renderList(); renderGroups(); renderBadges(); }
function renderList() {
  if (loadErr) return;
  var list = sorted().filter(function (c) { return chatFilter === 'all' || (chatFilter === 'dm' && !c.is_group) || (chatFilter === 'unread' && unread[c.id] > 0); });
  if (!chats.length) { $('chatList').innerHTML = stateHTML('cmt', 'Nog geen chats', 'Zoek bovenaan iemand op naam of gebruikersnaam en stuur een eerste bericht.', '<button class="btnw" data-new>' + ic('edit') + 'Nieuwe chat</button>'); return; }
  if (!list.length) { $('chatList').innerHTML = stateHTML(chatFilter === 'unread' ? 'check' : 'cmt', chatFilter === 'unread' ? 'Alles gelezen' : 'Geen privéchats', chatFilter === 'unread' ? 'Je hebt geen ongelezen berichten.' : 'Start een chat met één persoon via Nieuwe chat.'); return; }
  $('chatList').innerHTML = list.map(chatItem).join('');
}
function renderGroups() {
  if (loadErr) return;
  var list = sorted().filter(function (c) { return c.is_group; });
  $('groupList').innerHTML = list.length ? list.map(chatItem).join('') : stateHTML('users', 'Nog geen groepen', 'Maak een groep met je vrienden of klas. Jij wordt dan de admin.', '<button class="btnw" data-newgroup>' + ic('uplus') + 'Nieuwe groep</button>');
}
['chatList', 'groupList'].forEach(function (id) { $(id).addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (b) openChat(b.dataset.c); if (e.target.closest('[data-new]')) newChat(); if (e.target.closest('[data-newgroup]')) openGroupModal('new'); }); });
$('chatChips').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (!b) return; chatFilter = b.dataset.f; [].forEach.call($('chatChips').children, function (x) { x.classList.toggle('on', x === b); }); renderList(); });
$('newChat').onclick = newChat; $('emptyNew').onclick = newChat;
function newChat() { pickPerson('Nieuwe chat', 'Met wie wil je chatten?', 'Chatten', openDirect); }

/* ---------- zoeken ---------- */
var searchSel = 0, searchItems = [], searchT = null;
$('search').addEventListener('focus', runSearch);
$('search').addEventListener('input', function () { $('searchX').classList.toggle('hidden', !$('search').value); clearTimeout(searchT); searchT = setTimeout(runSearch, 160); });
$('searchX').onclick = function () { $('search').value = ''; $('searchX').classList.add('hidden'); $('drop').classList.add('hidden'); };
$('search').addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { $('search').value = ''; $('drop').classList.add('hidden'); $('search').blur(); }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); searchSel = Math.max(0, Math.min(searchItems.length - 1, searchSel + (e.key === 'ArrowDown' ? 1 : -1))); markSel(); }
  if (e.key === 'Enter') { e.preventDefault(); var it = searchItems[searchSel]; if (it) pickSearch(it); }
});
document.addEventListener('mousedown', function (e) { if (!e.target.closest('#srchBox')) $('drop').classList.add('hidden'); });
async function searchPeople(q, limit) {
  var qb = sb.from('profiles').select('*').neq('id', me.id).order('email').limit(limit || 30);
  var s = q.replace(/[%,()*]/g, ' ').trim();
  if (s) qb = qb.or('email.ilike.%' + s + '%,name.ilike.%' + s + '%' + (HAS_USERNAME ? ',username.ilike.%' + s + '%' : ''));
  var r = await qb; (r.data || []).forEach(function (p) { profiles[p.id] = p; }); return r.data || [];
}
function personItem(p, i, go) { return '<button class="it" data-i="' + i + '">' + avatar(p.id, 40, true) + '<div class="m"><b>' + esc(nameOf(p.id)) + '</b><div class="p"><span>' + esc(handleOf(p.id)) + '</span></div></div>' + (go ? '<span class="go">' + go + '</span>' : '') + '</button>'; }
async function runSearch() {
  var q = $('search').value.trim().toLowerCase();
  var people = await searchPeople(q, 30);
  var cs = q ? chats.filter(function (c) { return titleOf(c).toLowerCase().indexOf(q) >= 0; }).slice(0, 6) : [];
  searchItems = cs.map(function (c) { return { chat: c.id }; }).concat(people.map(function (p) { return { person: p.id }; }));
  var s = '';
  if (cs.length) s += '<h4>Chats</h4>' + cs.map(function (c, i) { return '<button class="it" data-i="' + i + '">' + avOf(c, 40, true) + '<div class="m"><b>' + esc(titleOf(c)) + '</b><div class="p">' + preview(c) + '</div></div></button>'; }).join('');
  s += '<h4>' + (q ? 'Mensen' : 'Iedereen op jimchat') + '</h4>';
  s += people.length ? people.map(function (p, i) { return personItem(p, cs.length + i, 'Chatten'); }).join('') : '<div class="none">' + (q ? 'Niemand gevonden met "' + esc(q) + '". Heeft die persoon al een account?' : 'Er zijn nog geen andere accounts.') + '</div>';
  $('drop').innerHTML = s; $('drop').classList.remove('hidden'); searchSel = 0; markSel();
}
function markSel() { $('drop').querySelectorAll('.it').forEach(function (b) { b.classList.toggle('sel', +b.dataset.i === searchSel); }); }
$('drop').addEventListener('click', function (e) { var b = e.target.closest('.it'); if (b) pickSearch(searchItems[+b.dataset.i]); });
function pickSearch(it) { $('drop').classList.add('hidden'); $('search').value = ''; $('searchX').classList.add('hidden'); $('search').blur(); if (it.chat) openChat(it.chat); else openDirect(it.person); }
function pickPerson(title, text, go, fn) {
  var list = [];
  modal('<h2>' + esc(title) + '</h2><p>' + esc(text) + '</p><div class="srch">' + ic('srch') + '<input data-q placeholder="Zoek op naam of gebruikersnaam" autocomplete="off"></div><div class="list" data-l>' + skel(3) + '</div><div class="foot"><button class="btng" data-close>Sluiten</button></div>', function (m, close) {
    var q = m.querySelector('[data-q]'), l = m.querySelector('[data-l]'), t = null;
    async function draw() { list = await searchPeople(q.value.trim().toLowerCase(), 40); l.innerHTML = list.length ? list.map(function (p, i) { return personItem(p, i, go); }).join('') : '<div class="state"><p>Niemand gevonden. Heeft die persoon al een account?</p></div>'; }
    q.oninput = function () { clearTimeout(t); t = setTimeout(draw, 160); };
    l.onclick = function (e) { var b = e.target.closest('[data-i]'); if (!b) return; close(); fn(list[+b.dataset.i].id); };
    draw(); setTimeout(function () { q.focus(); }, 30);
  });
}
async function openDirect(uid, then) {
  var ex = chats.find(function (c) { return !c.is_group && others(c.id).some(function (m) { return m.user_id === uid; }) && (members[c.id] || []).length === 2; });
  if (ex) { await openChat(ex.id); if (then) then(ex.id); return; }
  var r = await sb.from('chats').insert({ is_group: false, created_by: me.id }).select('*').single();
  if (r.error) return toast('Een chat maken lukte niet. ' + vertaal(r.error.message));
  var c = r.data, r2 = await sb.from('chat_members').insert([{ chat_id: c.id, user_id: me.id, role: 'admin' }, { chat_id: c.id, user_id: uid, role: 'member' }]);
  if (r2.error) { await sb.from('chats').delete().eq('id', c.id); return toast('Een chat maken lukte niet. ' + vertaal(r2.error.message)); }
  await loadChats(); await openChat(c.id); if (then) then(c.id); else setTimeout(function () { $('text').focus(); }, 50);
}

/* ---------- chat openen ---------- */
function closeChat() { cur = null; $('conv').classList.add('hidden'); $('bannedView').classList.add('hidden'); $('empty').classList.remove('hidden'); $('infoP').classList.add('hidden'); document.body.classList.remove('inchat'); renderLists(); }
async function openChat(id) {
  if (cur !== id) { replyTo = null; editId = null; $('text').value = ''; autosize(); cancelRec(); }
  cur = id; ls('jimchat-last', id); document.body.classList.add('inchat');
  $('empty').classList.add('hidden'); renderLists(); renderHeader();
  if (checkBan()) return;
  $('conv').classList.remove('hidden'); autosize(); renderCompose(); renderReply(); renderInfoIfOpen();
  if (!msgs[id]) { $('msgs').innerHTML = '<div class="sk" style="width:240px"></div><div class="sk" style="width:180px;align-self:flex-end"></div><div class="sk" style="width:300px"></div>'; await loadMsgs(id); }
  if (cur !== id) return;
  renderMsgs(true); markRead(id);
  if (innerWidth > 860) $('text').focus();
}
function checkBan() {
  var r = cur && myRow(cur);
  if (r && until(r.banned_until)) {
    $('conv').classList.add('hidden'); $('bannedView').classList.remove('hidden');
    $('banTitle').textContent = 'Je bent verbannen uit ' + titleOf(chat(cur));
    $('banText').textContent = 'Een admin heeft je verbannen ' + fmtUntil(r.banned_until) + '. Daarna kun je weer meelezen en meepraten.';
    return true;
  }
  $('bannedView').classList.add('hidden'); return false;
}
async function loadMsgs(id, before) {
  var q = sb.from('chat_messages').select('*').eq('chat_id', id).order('created_at', { ascending: false }).limit(60);
  if (before) q = q.lt('created_at', before);
  var r = await q; if (r.error) { $('msgs').innerHTML = stateHTML('info', 'Berichten laden niet', 'Check je internet en open de chat opnieuw.'); return; }
  var rows = (r.data || []).reverse();
  await fetchProfiles(rows.map(function (m) { return m.user_id; }));
  msgs[id] = before ? rows.concat(msgs[id] || []) : rows; more[id] = (r.data || []).length === 60;
}
var readT = {};
function markRead(id) {
  if (document.hidden || cur !== id) return;
  if (unread[id]) { unread[id] = 0; renderLists(); }
  clearTimeout(readT[id]); readT[id] = setTimeout(function () { sb.rpc('chat_mark_read', { c: id }); }, 300);
}
document.addEventListener('visibilitychange', function () { if (!document.hidden && cur) markRead(cur); });
$('back').onclick = function () { document.body.classList.remove('inchat'); cur = null; $('infoP').classList.add('hidden'); renderLists(); };
function typingIn(id) {
  var t = typing[id]; if (!t) return '';
  var ids = Object.keys(t).filter(function (u) { return now() - t[u] < 4000 && u !== me.id; }); if (!ids.length) return '';
  var c = chat(id); if (c && !c.is_group) return 'typt...';
  return ids.slice(0, 2).map(nameOf).join(', ') + (ids.length > 2 ? ' en anderen' : '') + (ids.length === 1 ? ' typt...' : ' typen...');
}
function renderHeader() {
  var c = chat(cur); if (!c) return;
  $('hAv').innerHTML = avOf(c, 48, true); $('hTitle').textContent = titleOf(c);
  var tp = typingIn(cur), sub = $('hSub'); sub.className = tp ? 'typ' : '';
  if (tp) sub.textContent = tp;
  else if (c.is_group) { var l = members[cur] || [], on = l.filter(function (m) { return online.has(m.user_id) && m.user_id !== me.id; }).length; sub.textContent = l.length + ' leden' + (on ? ', ' + on + ' online' : ''); }
  else { var o = others(cur)[0]; sub.textContent = o ? (online.has(o.user_id) ? 'Online, ' : '') + handleOf(o.user_id) : ''; }
  var dm = !c.is_group && others(cur).length === 1;
  $('hCall').classList.toggle('hidden', !dm); $('hVideo').classList.toggle('hidden', !dm);
}
$('hWho').onclick = function () { toggleInfo(); };
$('hInfo').onclick = function () { toggleInfo(); };
$('hCall').onclick = function () { startCall(cur, 'audio'); };
$('hVideo').onclick = function () { startCall(cur, 'video'); };

/* ---------- berichten tekenen ---------- */
function otherRead(m) { var o = others(m.chat_id); return o.length > 0 && o.every(function (x) { return x.last_read_at && x.last_read_at >= m.created_at; }); }
var JFAPPS = {
  pages: { name: 'jf.pages', label: 'Documenten', one: 'Document', table: 'documents', path: 'jf-pages', icon: 'pages' },
  cells: { name: 'jf.cells', label: 'Spreadsheets', one: 'Spreadsheet', table: 'workbooks', path: 'jf-cells', icon: 'cells' },
  pres: { name: 'jf.presentations', label: 'Presentaties', one: 'Presentatie', table: 'presentations', path: 'jf-presentations', icon: 'pres' },
  notes: { name: 'jf.notes', label: 'Notities', one: 'Notitie', table: 'notebooks', path: 'jf-notes', icon: 'notes' }
};
function jfIcon(k) { return '<img alt="" src="../jf-office/' + (JFAPPS[k] ? JFAPPS[k].icon : 'office') + '.svg">'; }
function fileHTML(f, mid) {
  if (f.jf && JFAPPS[f.jf]) { var a = JFAPPS[f.jf]; return '<a class="fc" href="' + esc(f.url) + '" target="_blank" rel="noopener"><span class="fi">' + jfIcon(f.jf) + '</span><div><b>' + esc(f.name || a.one) + '</b><small>' + a.name + ', openen</small></div>' + ic('arrowr') + '</a>'; }
  var u = esc(f.url || ''), n = esc(f.name || 'bestand'), t = f.type || '';
  if (/^image\//.test(t)) return '<img class="pic" src="' + u + '" alt="' + n + '" loading="lazy" data-view="' + u + '">';
  if (/^audio\//.test(t)) return '<div class="voice" data-voice="' + u + '" data-mid="' + esc(mid || '') + '"><button title="Afspelen">' + ic('play') + '</button><span class="bar"><i></i></span><small>' + (f.dur ? fmtDur(f.dur) : '0:00') + '</small></div>';
  var ext = (String(f.name || '').split('.').pop() || '').slice(0, 4);
  return '<a class="fc" href="' + u + '" target="_blank" rel="noopener" download="' + n + '"><span class="fi">' + esc(ext || ic('files')) + '</span><div><b>' + n + '</b><small>' + fsize(f.size || 0) + ', downloaden</small></div>' + ic('dl') + '</a>';
}
function callText(f, m) {
  var c = f.call || {}, mine = c.from === me.id, vid = c.type === 'video';
  if (c.status === 'done') return (vid ? 'Videogesprek' : 'Gesprek') + ', ' + fmtDurLong(c.dur || 0);
  if (c.status === 'missed') return mine ? (vid ? 'Videogesprek' : 'Gesprek') + ', niet opgenomen' : 'Gemiste oproep van ' + nameOf(c.from);
  if (c.status === 'declined') return mine ? 'Niet opgenomen' : 'Oproep geweigerd';
  if (c.status === 'busy') return 'In gesprek, niet opgenomen';
  return 'Gesprek mislukt';
}
function msgHTML(m, prev) {
  if (m.kind === 'system') {
    if (m.file && m.file.call) { var c = m.file.call, miss = c.status !== 'done' && c.from !== me.id; return '<div class="sys call' + (miss ? ' miss' : '') + '" data-m="' + m.id + '">' + ic(c.type === 'video' ? 'video' : 'phone', 1) + esc(callText(m.file, m)) + ', ' + fmtTime(m.created_at) + '</div>'; }
    return '<div class="sys" data-m="' + m.id + '">' + esc(m.body) + '</div>';
  }
  var mine = m.user_id === me.id, ch = chat(m.chat_id), grp = ch && ch.is_group;
  var cont = prev && prev.kind !== 'system' && prev.user_id === m.user_id && new Date(m.created_at) - new Date(prev.created_at) < 4 * 60000 && sameDay(new Date(prev.created_at), new Date(m.created_at));
  var inner = '', box;
  if (m.reply_to && !m.deleted) { var o = (msgs[m.chat_id] || []).find(function (x) { return x.id === m.reply_to; }); inner += '<span class="q" data-jump="' + m.reply_to + '"><b>' + (o ? esc(o.user_id === me.id ? 'Jij' : nameOf(o.user_id)) : 'Bericht') + '</b>' + (o ? esc(o.deleted ? 'Verwijderd bericht' : clean(o.body).slice(0, 120)) : 'Ouder bericht') + '</span>'; }
  if (m.deleted) box = '<div class="b del">Dit bericht is verwijderd</div>';
  else if (m.kind === 'file' && m.file) box = (inner ? '<div class="b">' + inner + '</div>' : '') + fileHTML(m.file, m.id);
  else box = '<div class="b">' + inner + linkify(m.body) + '</div>';
  var read = mine && !m.deleted && otherRead(m);
  var meta = '<span class="meta">' + (m.edited_at && !m.deleted ? 'bewerkt, ' : '') + fmtTime(m.created_at) + (mine && !m.deleted ? ' ' + ic(read ? 'checks' : 'check', 1) + (read ? ' Gelezen' : '') : '') + '</span>';
  var canEdit = mine && !m.deleted && m.kind !== 'file', canDel = !m.deleted && (mine || isAdmin(m.chat_id));
  var acts = m.deleted ? '' : '<div class="acts"><button data-act="reply" title="Antwoorden">' + ic('reply', 1) + '</button>' + (m.kind !== 'file' ? '<button data-act="copy" title="Kopiëren">' + ic('copy', 1) + '</button>' : '') + (canEdit ? '<button data-act="edit" title="Bewerken">' + ic('edit', 1) + '</button>' : '') + (canDel ? '<button data-act="del" title="Verwijderen">' + ic('trash', 1) + '</button>' : '') + '</div>';
  var avs = grp && !mine ? '<span class="avs">' + (cont ? '' : avatar(m.user_id, 32)) + '</span>' : '';
  return '<div class="mg' + (mine ? ' me' : '') + (cont ? '' : ' first') + '" data-m="' + m.id + '">' + avs + '<div class="col">' + (grp && !mine && !cont ? '<span class="nm">' + esc(nameOf(m.user_id)) + '</span>' : '') + box + meta + '</div>' + acts + '</div>';
}
function renderMsgs(toBottom) {
  var box = $('msgs'), list = msgs[cur] || [], atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80, oldH = box.scrollHeight, oldTop = box.scrollTop;
  var s = more[cur] ? '<button class="btng sm more" id="loadMore">Oudere berichten laden</button>' : '';
  if (!list.length) { var c = chat(cur); s += '<div class="state" style="margin-top:auto">' + (c ? avOf(c, 64) : '') + '<h3>' + esc(c ? titleOf(c) : '') + '</h3><p>Nog geen berichten. Stuur als eerste iets.</p></div>'; }
  var lastDay = '';
  list.forEach(function (m, i) { var d = new Date(m.created_at).toDateString(); if (d !== lastDay) { s += '<div class="day">' + fmtDay(m.created_at) + '</div>'; lastDay = d; } s += msgHTML(m, i ? list[i - 1] : null); });
  box.innerHTML = s;
  if (toBottom === true || (toBottom !== 'keep' && atBottom)) box.querySelectorAll('img.pic').forEach(function (im) { im.addEventListener('load', function () { box.scrollTop = box.scrollHeight; }, { once: true }); });
  if (toBottom === 'keep') box.scrollTop = box.scrollHeight - oldH + oldTop;
  else if (toBottom || atBottom) box.scrollTop = box.scrollHeight;
  if (player.mid) syncPlayer();
}
$('msgs').addEventListener('dblclick', function (e) { var row = e.target.closest('.mg'); if (!row || e.target.closest('a,img,.acts,.voice')) return; var m = findMsg(row.dataset.m); if (!m || m.deleted) return; window.getSelection().removeAllRanges(); replyTo = m.id; editId = null; renderReply(); $('text').focus(); });
function findMsg(id) { return (msgs[cur] || []).find(function (x) { return x.id === id; }); }
$('msgs').addEventListener('click', async function (e) {
  if (e.target.id === 'loadMore') { var id = cur, first = (msgs[id] || [])[0]; e.target.textContent = 'Laden...'; await loadMsgs(id, first && first.created_at); if (cur === id) renderMsgs('keep'); return; }
  var v = e.target.closest('[data-view]'); if (v) { viewImage(v.dataset.view); return; }
  var vo = e.target.closest('[data-voice]'); if (vo) { playVoice(vo); return; }
  var j = e.target.closest('[data-jump]'); if (j) { var el = $('msgs').querySelector('[data-m="' + j.dataset.jump + '"]'); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(function () { el.classList.remove('flash'); }, 1300); } return; }
  var row = e.target.closest('.mg'); if (!row) return;
  var m = findMsg(row.dataset.m); if (!m) return;
  var a = e.target.closest('[data-act]');
  if (!a) { if (matchMedia('(hover: none)').matches) { $('msgs').querySelectorAll('.mg.touch').forEach(function (r) { if (r !== row) r.classList.remove('touch'); }); row.classList.toggle('touch'); } return; }
  var act = a.dataset.act;
  if (act === 'copy') { try { await navigator.clipboard.writeText(m.body); toast('Bericht gekopieerd'); } catch (x) { toast('Kopiëren lukte niet. Selecteer de tekst en kopieer hem zelf.'); } return; }
  if (act === 'reply') { replyTo = m.id; editId = null; renderReply(); $('text').focus(); }
  if (act === 'edit') { editId = m.id; replyTo = null; $('text').value = m.body; autosize(); renderReply(); $('text').focus(); }
  if (act === 'del') {
    if (!(await confirmBox('Bericht verwijderen?', m.user_id === me.id ? 'Het bericht verdwijnt voor iedereen in deze chat.' : 'Je verwijdert als admin het bericht van ' + nameOf(m.user_id) + ' voor iedereen.', 'Verwijder bericht', true))) return;
    var r = await sb.from('chat_messages').update({ deleted: true, body: '-' }).eq('id', m.id);
    if (r.error) return toast('Verwijderen lukte niet. ' + vertaal(r.error.message)); m.deleted = true; m.body = '-'; renderMsgs();
  }
});
function viewImage(u) { var d = h('div', 'viewer', '<img alt="" src="' + esc(u) + '">'); d.onclick = function () { d.remove(); }; document.body.appendChild(d); }

/* ---------- spraakberichten afspelen ---------- */
var player = { audio: new Audio(), mid: null };
player.audio.addEventListener('timeupdate', syncPlayer);
player.audio.addEventListener('ended', function () { player.mid = null; syncPlayer(true); });
function playVoice(el) {
  var u = el.dataset.voice, mid = el.dataset.mid || u;
  if (player.mid === mid && !player.audio.paused) { player.audio.pause(); syncPlayer(); return; }
  if (player.mid !== mid) { syncPlayer(true); player.audio.src = u; player.mid = mid; }
  player.audio.play().catch(function () { toast('Dit spraakbericht kan je browser niet afspelen.'); });
  syncPlayer();
}
function syncPlayer(reset) {
  document.querySelectorAll('.voice').forEach(function (v) {
    var on = !reset && player.mid && (v.dataset.mid || v.dataset.voice) === player.mid, a = player.audio;
    v.querySelector('button').innerHTML = ic(on && !a.paused ? 'pause' : 'play');
    v.querySelector('.bar i').style.width = on && a.duration ? (a.currentTime / a.duration * 100) + '%' : '0';
    if (on && a.duration && isFinite(a.duration)) v.querySelector('small').textContent = fmtDur(a.paused ? a.duration : a.currentTime);
  });
}

/* ---------- typen en versturen ---------- */
function autosize() { var t = $('text'); if (!t.offsetParent) { t.style.height = ''; updateComp(); return; } t.style.height = 'auto'; t.style.height = Math.min(160, t.scrollHeight) + 'px'; updateComp(); }
function updateComp() { var has = !!$('text').value.trim() || rec.on; $('sendBtn').classList.toggle('hidden', !has); $('micBtn').classList.toggle('hidden', has); }
$('text').addEventListener('input', function () { autosize(); if (live && cur && now() - lastTyping > 2000 && $('text').value.trim()) { lastTyping = now(); live.send({ type: 'broadcast', event: 'typing', payload: { chat: cur, user: me.id } }); } });
$('text').addEventListener('keydown', function (e) {
  var enterSends = ls('jimchat-enter') !== '0';
  if (e.key === 'Enter' && !e.isComposing && ((enterSends && !e.shiftKey) || (!enterSends && (e.ctrlKey || e.metaKey)))) { e.preventDefault(); send(); }
  if (e.key === 'Escape' && (replyTo || editId)) { if (editId) { $('text').value = ''; autosize(); } replyTo = null; editId = null; renderReply(); }
  if (e.key === 'ArrowUp' && !$('text').value) { var m = (msgs[cur] || []).slice().reverse().find(function (x) { return x.user_id === me.id && !x.deleted && x.kind === 'text'; }); if (m) { e.preventDefault(); editId = m.id; $('text').value = m.body; autosize(); renderReply(); } }
});
$('sendBtn').onclick = function () { if (rec.on) stopRec(true); else send(); };
function renderReply() {
  var m = (replyTo || editId) && findMsg(replyTo || editId);
  $('replyBar').classList.toggle('hidden', !m);
  if (m) { $('replyBar').querySelector('use').setAttribute('href', editId ? '#edit' : '#reply'); $('rbName').textContent = editId ? 'Bericht bewerken' : 'Antwoord op ' + (m.user_id === me.id ? 'jezelf' : nameOf(m.user_id)); $('rbText').textContent = clean(m.body); }
}
$('rbX').onclick = function () { if (editId) { $('text').value = ''; autosize(); } replyTo = null; editId = null; renderReply(); };
async function send() {
  var body = $('text').value.trim(); if (!body || !cur) return;
  var id = cur;
  if (editId) {
    var m = findMsg(editId); editId = null; $('text').value = ''; autosize(); renderReply();
    if (!m || m.body === body) return;
    var r = await sb.from('chat_messages').update({ body: body, edited_at: new Date().toISOString() }).eq('id', m.id);
    if (r.error) return toast('Bewerken lukte niet. ' + vertaal(r.error.message)); m.body = body; m.edited_at = new Date().toISOString(); renderMsgs(); return;
  }
  var row = { chat_id: id, user_id: me.id, body: body, reply_to: replyTo || null };
  $('text').value = ''; autosize(); replyTo = null; renderReply();
  var r2 = await sb.from('chat_messages').insert(row).select('*').single();
  if (r2.error) { $('text').value = body; autosize(); return toast(/security|violates/.test(r2.error.message) ? 'Je kunt hier op dit moment geen berichten sturen.' : 'Je bericht is niet verstuurd. Check je internet en probeer het opnieuw.'); }
  addMsg(r2.data);
}
function addMsg(m) {
  var l = msgs[m.chat_id];
  if (l && !l.some(function (x) { return x.id === m.id; })) { l.push(m); l.sort(function (a, b) { return String(a.created_at).localeCompare(String(b.created_at)); }); }
  var c = chat(m.chat_id); if (c && String(m.created_at) >= String(c.last_at || '')) { c.last_at = m.created_at; c.last_text = (m.kind === 'system' && m.file && m.file.call ? callText(m.file, m) : m.body).slice(0, 140); c.last_user = m.user_id; }
  if (m.chat_id === cur) { renderMsgs(m.user_id === me.id); markRead(cur); }
  if (m.kind === 'system' && m.file && m.file.call) { callLog = null; if (tab === 'calls') loadCalls(); }
  if (m.kind === 'file') { fileLog = null; if (tab === 'files') loadFiles(); }
  renderLists();
}
function renderCompose() {
  var r = cur && myRow(cur), muted = r && until(r.muted_until);
  $('comp').classList.toggle('hidden', !!muted); $('blocked').classList.toggle('hidden', !muted);
  if (muted) $('blocked').innerHTML = ic('ban') + '<span>Een admin heeft je geblokkeerd. Je kunt ' + esc(fmtUntil(r.muted_until)) + ' geen berichten sturen in deze groep, maar je kunt wel meelezen.</span>';
}

/* ---------- bijlagen ---------- */
$('attBtn').onclick = function () {
  popMenu($('attBtn'), [
    { t: 'Foto of bestand uploaden', ic: 'clip', fn: function () { $('fileIn').click(); } },
    { t: 'Uit jf.office sturen', ic: 'files', fn: openJf }
  ]);
};
$('fileIn').onchange = function (e) { var fs = [].slice.call(e.target.files); e.target.value = ''; uploadFiles(fs); };
async function uploadFiles(files, extra) {
  if (!cur || !files.length) return; var id = cur, r = myRow(id);
  if (r && until(r.muted_until)) return toast('Je kunt hier op dit moment niks sturen.');
  for (var k = 0; k < files.length; k++) {
    var f = files[k];
    if (f.size > 25 * 1024 * 1024) { toast(f.name + ' is groter dan 25 MB. Stuur een kleiner bestand.'); continue; }
    var safe = (f.name || 'bestand').normalize('NFD').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80) || 'bestand';
    var path = id + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + '-' + safe;
    var t = h('div', 'toast', '<span>' + esc(f.name) + ' uploaden...</span>'); $('toasts').appendChild(t);
    var up = await sb.storage.from(CHAT_BUCKET).upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false });
    t.remove();
    if (up.error) { toast('Uploaden van ' + f.name + ' lukte niet. Probeer het opnieuw.'); continue; }
    var url = sb.storage.from(CHAT_BUCKET).getPublicUrl(path).data.publicUrl;
    var file = Object.assign({ path: path, url: url, name: f.name || safe, size: f.size, type: f.type || '' }, extra || {});
    var body = /^audio\//.test(file.type) ? 'Spraakbericht' : /^image\//.test(file.type) ? 'Foto' : 'Bestand: ' + file.name.slice(0, 200);
    var ins = await sb.from('chat_messages').insert({ chat_id: id, user_id: me.id, kind: 'file', body: body, file: file }).select('*').single();
    if (ins.error) { toast('Versturen lukte niet. Probeer het opnieuw.'); continue; }
    addMsg(ins.data);
  }
}
$('text').addEventListener('paste', function (e) { var fs = [].slice.call((e.clipboardData && e.clipboardData.files) || []); if (fs.length) { e.preventDefault(); uploadFiles(fs.map(function (f) { return f.name && f.name !== 'image.png' ? f : new File([f], 'foto-' + new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-') + '.png', { type: f.type }); })); } });
var dz = 0;
function hasFiles(e) { return e.dataTransfer && [].indexOf.call(e.dataTransfer.types, 'Files') >= 0; }
$('conv').addEventListener('dragenter', function (e) { if (!hasFiles(e)) return; e.preventDefault(); dz++; if (!$('dropz')) { var d = h('div', 'dropz', ic('clip') + 'Laat los om te sturen'); d.id = 'dropz'; $('conv').appendChild(d); } });
$('conv').addEventListener('dragleave', function (e) { if (!hasFiles(e)) return; dz = Math.max(0, dz - 1); if (!dz && $('dropz')) $('dropz').remove(); });
$('conv').addEventListener('dragover', function (e) { if (hasFiles(e)) e.preventDefault(); });
$('conv').addEventListener('drop', function (e) { if (!hasFiles(e)) return; e.preventDefault(); dz = 0; if ($('dropz')) $('dropz').remove(); uploadFiles([].slice.call(e.dataTransfer.files)); });

/* ---------- spraakbericht opnemen ---------- */
var rec = { on: false, mr: null, chunks: [], t0: 0, timer: null, stream: null };
$('micBtn').onclick = async function () {
  if (!navigator.mediaDevices || !window.MediaRecorder) return toast('Je browser kan geen spraakberichten opnemen.');
  try { rec.stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return toast('jimchat mag je microfoon niet gebruiken. Geef toestemming in je browser en probeer het opnieuw.'); }
  rec.chunks = []; rec.mr = new MediaRecorder(rec.stream); rec.mr.ondataavailable = function (e) { if (e.data.size) rec.chunks.push(e.data); };
  rec.mr.start(); rec.on = true; rec.t0 = now(); rec.send = false;
  $('inBox').classList.add('hidden'); $('recBox').classList.remove('hidden'); updateComp();
  rec.timer = setInterval(function () { var s = (now() - rec.t0) / 1000; $('recT').textContent = fmtDur(s); if (s >= 300) stopRec(true); }, 250);
};
$('recX').onclick = function () { cancelRec(); };
function cancelRec() { if (!rec.on) return; rec.send = false; finishRec(); }
function stopRec(sendIt) { if (!rec.on) return; rec.send = sendIt; finishRec(); }
function finishRec() {
  var r = rec, dur = (now() - r.t0) / 1000; clearInterval(r.timer); r.on = false;
  $('inBox').classList.remove('hidden'); $('recBox').classList.add('hidden'); $('recT').textContent = '0:00'; updateComp();
  r.mr.onstop = function () {
    r.stream.getTracks().forEach(function (t) { t.stop(); });
    if (!r.send) return; if (dur < 1) return toast('Je spraakbericht was te kort');
    var type = r.mr.mimeType || 'audio/webm', ext = /mp4/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : 'webm';
    var file = new File(r.chunks, 'spraakbericht-' + new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-') + '.' + ext, { type: type.split(';')[0] });
    uploadFiles([file], { dur: Math.round(dur) });
  };
  r.mr.stop();
}

/* ---------- jf.office bestanden sturen ---------- */
var JF_OWN = null;
async function jfOwner() {
  if (JF_OWN) return JF_OWN;
  try { JF_OWN = localStorage.getItem('jf-owncol-' + me.id) || null; } catch (e) {}
  var names = ['user_id', 'owner', 'owner_id', 'created_by', 'uid', 'author'], tables = ['documents', 'workbooks', 'presentations', 'notebooks'];
  for (var t = 0; t < tables.length && !JF_OWN; t++) {
    var r = await sb.from(tables[t]).select('*').limit(20); if (r.error || !r.data || !r.data.length) continue;
    var row = r.data.find(function (x) { return Object.keys(x).some(function (k) { return x[k] === me.id && k !== 'id'; }); });
    JF_OWN = (row && Object.keys(row).find(function (k) { return row[k] === me.id && k !== 'id'; })) || names.find(function (n) { return n in r.data[0]; }) || null;
  }
  if (JF_OWN) try { localStorage.setItem('jf-owncol-' + me.id, JF_OWN); } catch (e) {}
  return JF_OWN;
}
function openJf() {
  if (!cur) return; var jtab = 'pages', items = [], id = cur;
  modal('<h2>Uit jf.office sturen</h2><p>Kies een bestand. Iedereen in de chat kan het dan bekijken, alleen jij kunt het bewerken.</p><div class="chips" data-tabs>' + Object.keys(JFAPPS).map(function (k) { return '<button data-jt="' + k + '">' + JFAPPS[k].label + '</button>'; }).join('') + '</div><div class="srch">' + ic('srch') + '<input data-q placeholder="Zoek op naam" autocomplete="off"></div><div class="list" data-l></div><div class="foot"><button class="btng" data-close>Sluiten</button></div>', function (m, close) {
    var l = m.querySelector('[data-l]'), q = m.querySelector('[data-q]');
    async function load() {
      m.querySelectorAll('[data-jt]').forEach(function (b) { b.classList.toggle('on', b.dataset.jt === jtab); });
      l.innerHTML = skel(3); var a = JFAPPS[jtab], t = jtab;
      var col = await jfOwner(), qq = sb.from(a.table).select('id,title,updated_at,is_public').is('deleted_at', null); if (col) qq = qq.eq(col, me.id);
      var r = await qq.order('updated_at', { ascending: false }).limit(100);
      if (t !== jtab) return;
      if (r.error) { l.innerHTML = '<div class="state"><p>Je bestanden laden niet. Check je internet en probeer het opnieuw.</p></div>'; return; }
      items = (r.data || []).map(function (x) { return { id: x.id, title: x.title, pub: x.is_public, at: x.updated_at }; }); draw();
    }
    function draw() {
      var a = JFAPPS[jtab], s = q.value.trim().toLowerCase(), f = items.filter(function (x) { return !s || String(x.title || '').toLowerCase().indexOf(s) >= 0; });
      l.innerHTML = f.length ? f.map(function (x) { return '<button class="it" data-ji="' + items.indexOf(x) + '"><span class="av a40" style="background:none;border-radius:0">' + jfIcon(jtab) + '</span><div class="m"><b>' + esc(x.title || 'Naamloos') + '</b><div class="p"><span>' + fmtList(x.at) + (x.pub ? ', al gedeeld' : '') + '</span></div></div><span class="go">Sturen</span></button>'; }).join('') : '<div class="state"><p>' + (s ? 'Niks gevonden met "' + esc(s) + '".' : 'Je hebt nog geen ' + a.label.toLowerCase() + ' in ' + a.name + '.') + '</p></div>';
    }
    m.querySelector('[data-tabs]').onclick = function (e) { var b = e.target.closest('[data-jt]'); if (b) { jtab = b.dataset.jt; load(); } };
    q.oninput = draw;
    l.onclick = async function (e) {
      var b = e.target.closest('[data-ji]'); if (!b) return; var x = items[+b.dataset.ji], a = JFAPPS[jtab], k = jtab;
      b.querySelector('.go').textContent = 'Bezig...';
      if (!x.pub) { var u = await sb.from(a.table).update({ is_public: true }).eq('id', x.id); if (u.error) { b.querySelector('.go').textContent = 'Sturen'; return toast('Delen lukte niet. Probeer het opnieuw.'); } x.pub = true; }
      var file = { jf: k, id: x.id, name: x.title || a.one, url: new URL('../' + a.path + '/?view=' + x.id, location.href).href };
      var r = await sb.from('chat_messages').insert({ chat_id: id, user_id: me.id, kind: 'file', body: a.name + ': ' + String(file.name).slice(0, 200), file: file }).select('*').single();
      if (r.error) { b.querySelector('.go').textContent = 'Sturen'; return toast('Versturen lukte niet. Probeer het opnieuw.'); }
      close(); addMsg(r.data);
    };
    load();
  });
}
