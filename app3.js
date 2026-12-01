/* jimchat 2 - deel 3: calls, bestanden, instellingen, info, groepen, live */

/* ---------- tab calls ---------- */
var callLog = null, callFilter = 'all';
async function loadCalls() {
  if (!callLog) {
    $('callList').innerHTML = skel(4);
    var r = await sb.from('chat_messages').select('*').eq('kind', 'system').not('file', 'is', null).order('created_at', { ascending: false }).limit(150);
    if (r.error) { $('callList').innerHTML = stateHTML('info', 'Je gesprekken laden niet', 'Check je internet en probeer het opnieuw.'); return; }
    callLog = (r.data || []).filter(function (m) { return m.file && m.file.call; });
    await fetchProfiles(callLog.map(function (m) { return m.file.call.from; }));
  }
  renderCalls();
}
function renderCalls() {
  var l = (callLog || []).filter(function (m) { var c = m.file.call; return callFilter === 'all' || (c.status !== 'done' && c.from !== me.id); });
  if (!l.length) { $('callList').innerHTML = stateHTML('phone', callFilter === 'all' ? 'Nog geen gesprekken' : 'Geen gemiste oproepen', callFilter === 'all' ? 'Bel iemand met het telefoontje bovenaan, of open een chat en tik op bellen.' : 'Als je een oproep mist, zie je hem hier.'); return; }
  $('callList').innerHTML = l.map(function (m) {
    var c = m.file.call, ch = chat(m.chat_id), mine = c.from === me.id, miss = c.status !== 'done' && !mine;
    var sub = (mine ? ic('out', 1) : ic('in', 1)) + '<span>' + esc(c.status === 'done' ? (mine ? 'Uitgaand, ' : 'Inkomend, ') + fmtDurLong(c.dur || 0) : miss ? 'Gemist' : 'Niet opgenomen') + ', ' + fmtList(m.created_at) + '</span>';
    return '<div class="it" data-cc="' + m.chat_id + '">' + (ch ? avOf(ch, 40) : avatar(c.from, 40)) + '<div class="m"><b>' + esc(ch ? titleOf(ch) : nameOf(c.from)) + '</b><div class="p' + (miss ? ' miss' : '') + '">' + sub + '</div></div>' +
      '<button class="ib sm" data-call="audio" title="Bellen">' + ic('phone', 1) + '</button><button class="ib sm" data-call="video" title="Videobellen">' + ic('video', 1) + '</button></div>';
  }).join('');
}
$('callChips').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (!b) return; callFilter = b.dataset.f; [].forEach.call($('callChips').children, function (x) { x.classList.toggle('on', x === b); }); renderCalls(); });
$('callList').addEventListener('click', function (e) { var row = e.target.closest('[data-cc]'); if (!row) return; var b = e.target.closest('[data-call]'); if (b) startCall(row.dataset.cc, b.dataset.call); else if (chat(row.dataset.cc)) openChat(row.dataset.cc); });
$('newCall').onclick = function () { pickPerson('Iemand bellen', 'Wie wil je bellen?', 'Bellen', function (uid) { openDirect(uid, function (cid) { startCall(cid, 'audio'); }); }); };

/* ---------- tab bestanden ---------- */
var fileLog = null, fileFilter = 'all';
async function loadFiles() {
  if (!fileLog) {
    $('fileList').innerHTML = skel(4);
    var r = await sb.from('chat_messages').select('*').eq('kind', 'file').order('created_at', { ascending: false }).limit(200);
    if (r.error) { $('fileList').innerHTML = stateHTML('info', 'Je bestanden laden niet', 'Check je internet en probeer het opnieuw.'); return; }
    fileLog = (r.data || []).filter(function (m) { return m.file && !m.deleted; });
    await fetchProfiles(fileLog.map(function (m) { return m.user_id; }));
  }
  renderFiles();
}
function fileKind(f) { if (f.jf) return 'jf'; if (/^image\//.test(f.type || '')) return 'img'; if (/^audio\//.test(f.type || '')) return 'voice'; return 'doc'; }
function renderFiles() {
  var l = (fileLog || []).filter(function (m) { return fileFilter === 'all' || fileKind(m.file) === fileFilter; });
  if (!l.length) { $('fileList').innerHTML = stateHTML('files', 'Nog geen bestanden', 'Alles wat jij en je vrienden in chats sturen, foto\'s, spraakberichten en jf.office bestanden, vind je hier terug.'); return; }
  $('fileList').innerHTML = l.map(function (m) {
    var f = m.file, k = fileKind(f), ch = chat(m.chat_id);
    var icon = k === 'img' ? '<span class="av a40" style="border-radius:12px"><img alt="" src="' + esc(f.url) + '" style="border-radius:12px" loading="lazy"></span>' : k === 'jf' ? '<span class="av a40" style="background:none;border-radius:0">' + jfIcon(f.jf) + '</span>' : '<span class="av a40" style="border-radius:12px">' + ic(k === 'voice' ? 'mic' : 'files') + '</span>';
    var name = k === 'voice' ? 'Spraakbericht' + (f.dur ? ', ' + fmtDur(f.dur) : '') : f.name || 'Bestand';
    return '<div class="it" data-fm="' + m.id + '">' + icon + '<div class="m"><b>' + esc(name) + '</b><div class="p"><span>' + esc((m.user_id === me.id ? 'Jij' : nameOf(m.user_id)) + (ch && ch.is_group ? ' in ' + titleOf(ch) : '') + ', ' + fmtList(m.created_at)) + '</span></div></div><button class="ib sm" data-goto title="Naar de chat">' + ic('cmt', 1) + '</button></div>';
  }).join('');
}
$('fileChips').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (!b) return; fileFilter = b.dataset.f; [].forEach.call($('fileChips').children, function (x) { x.classList.toggle('on', x === b); }); renderFiles(); });
$('fileList').addEventListener('click', function (e) {
  var row = e.target.closest('[data-fm]'); if (!row) return; var m = (fileLog || []).find(function (x) { return x.id === row.dataset.fm; }); if (!m) return;
  if (e.target.closest('[data-goto]')) { if (chat(m.chat_id)) openChat(m.chat_id); return; }
  var f = m.file; if (fileKind(f) === 'img') viewImage(f.url); else window.open(f.url, '_blank', 'noopener');
});

/* ---------- tab instellingen ---------- */
function tg(on) { return '<span class="tg' + (on ? ' on' : '') + '"></span>'; }
function notifOn() { return 'Notification' in window && Notification.permission === 'granted' && ls('jimchat-notif') !== '0'; }
function soundOn() { return ls('jimchat-sound') !== '0'; }
function renderSettings() {
  var p = profiles[me.id] || {};
  $('setList').innerHTML =
    '<button class="prev" data-s="profile">' + avatar(me.id, 64) + '<div style="flex:1;text-align:left"><b>' + esc(nameOf(me.id)) + '</b><small>' + esc(handleOf(me.id)) + '</small></div>' + ic('right') + '</button>' +
    '<div class="setcap">Meldingen</div><div class="set">' +
    '<button data-s="notif">' + ic('bell') + 'Meldingen op dit apparaat' + tg(notifOn()) + '</button>' +
    '<button data-s="sound">' + ic('vol') + 'Geluid bij nieuwe berichten' + tg(soundOn()) + '</button>' +
    '<button data-s="enter">' + ic('enter') + 'Enter verstuurt je bericht' + tg(ls('jimchat-enter') !== '0') + '</button></div>' +
    '<div class="setcap">Account</div><div class="set">' +
    '<div>' + ic('lock') + 'Gebruikersnaam<small>' + esc(handleOf(me.id)) + '</small></div>' +
    '<button data-s="pw">' + ic('key') + 'Wachtwoord veranderen</button>' +
    '<button data-s="read">' + ic('checks') + 'Alles als gelezen markeren</button></div>' +
    '<div class="set"><button data-s="office">' + ic('home') + 'Naar jf.office</button><button data-s="out" class="bad">' + ic('logout') + 'Uitloggen</button></div>';
}
$('setList').addEventListener('click', async function (e) {
  var b = e.target.closest('[data-s]'); if (!b) return; var s = b.dataset.s;
  if (s === 'profile') editProfile();
  if (s === 'notif') {
    if (!('Notification' in window)) return toast('Je browser kan geen meldingen laten zien.');
    if (notifOn()) { ls('jimchat-notif', '0'); toast('Meldingen staan uit'); }
    else { var r = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission(); if (r === 'granted') { ls('jimchat-notif', '1'); toast('Meldingen staan aan'); } else toast('Je browser blokkeert meldingen. Zet ze aan in de site-instellingen van je browser.'); }
  }
  if (s === 'sound') { ls('jimchat-sound', soundOn() ? '0' : '1'); if (soundOn()) ping(); }
  if (s === 'enter') { ls('jimchat-enter', ls('jimchat-enter') === '0' ? '1' : '0'); toast(ls('jimchat-enter') === '0' ? 'Versturen doe je nu met Ctrl en Enter' : 'Enter verstuurt je bericht'); }
  if (s === 'pw') { var p = await promptBox('Wachtwoord veranderen', 'Nieuw wachtwoord, minstens 6 tekens', '', 'Bewaar wachtwoord', 'password'); if (!p) return; if (p.length < 6) return toast('Kies een wachtwoord van minstens 6 tekens.'); var u = await sb.auth.updateUser({ password: p }); toast(u.error ? 'Veranderen lukte niet. ' + vertaal(u.error.message) : 'Je wachtwoord is veranderd'); }
  if (s === 'read') { var ids = Object.keys(unread).filter(function (k) { return unread[k] > 0 && chat(k); }); if (!ids.length) return toast('Je hebt geen ongelezen berichten'); ids.forEach(function (k) { unread[k] = 0; }); renderLists(); await Promise.all(ids.map(function (k) { return sb.rpc('chat_mark_read', { c: k }); })); toast(ids.length + (ids.length === 1 ? ' chat' : ' chats') + ' gelezen'); }
  if (s === 'office') location.href = '../jf-office/';
  if (s === 'out') { if (!(await confirmBox('Uitloggen?', 'Je logt ook uit bij jf.office op dit apparaat.', 'Log uit'))) return; stopLive(); await sb.auth.signOut(); }
  if (tab === 'settings') renderSettings();
});
function editProfile() {
  var p = profiles[me.id] || {}, av = p.avatar || '';
  modal('<h2>Je profiel</h2><div class="agrid" data-g></div><button class="upl" data-up>' + ic('cam') + 'Eigen foto kiezen</button><div><label class="lbl">Je naam</label><input class="inp" data-n maxlength="40"></div><div class="foot"><button class="btng" data-close>Annuleren</button><button class="btnw" data-ok>Bewaar profiel</button></div>', function (m, close) {
    var g = m.querySelector('[data-g]'), n = m.querySelector('[data-n]'); n.value = nameOf(me.id);
    function draw() { g.innerHTML = (/^data:|^https:/.test(av) ? '<button class="sel" data-av="' + esc(av) + '">' + avatarOfVal(av, '', 56) + '</button>' : '') + AVS.map(function (a, i) { return '<button class="' + (av === 'p' + i ? 'sel' : '') + '" data-av="p' + i + '">' + avatarOfVal('p' + i, '', 56) + '</button>'; }).join(''); }
    g.onclick = function (e) { var b = e.target.closest('[data-av]'); if (b) { av = b.dataset.av; draw(); } };
    m.querySelector('[data-up]').onclick = async function () { var f = await pickFile('image/*'); if (!f) return; try { av = (await squareImage(f, 128)).url; draw(); } catch (x) { toast('Deze foto kan jimchat niet lezen. Kies een andere.'); } };
    m.querySelector('[data-ok]').onclick = async function () { var name = n.value.trim(); if (!name) return toast('Vul je naam in'); if (await saveProfile({ name: name.slice(0, 40), avatar: av })) { close(); renderMe(); renderSettings(); renderLists(); if (cur) renderMsgs(); toast('Je profiel is bijgewerkt'); } };
    draw();
  });
}

/* ---------- info en admin ---------- */
function toggleInfo() { var open = $('infoP').classList.contains('hidden'); $('infoP').classList.toggle('hidden', !open); if (open) renderInfo(); }
function renderInfoIfOpen() { if (!$('infoP').classList.contains('hidden')) renderInfo(); }
function renderInfo() {
  var c = chat(cur); if (!c) return; var adm = isAdmin(cur);
  var l = (members[cur] || []).slice().sort(function (a, b) { return (b.role === 'admin') - (a.role === 'admin') || nameOf(a.user_id).localeCompare(nameOf(b.user_id)); });
  var s = '<div class="ihead"><b>' + (c.is_group ? 'Groepsinfo' : 'Info') + '</b><button class="ib ghost" data-ia="close" title="Sluiten">' + ic('x') + '</button></div>';
  if (!c.is_group) {
    var o = others(cur)[0];
    s += '<div class="itop">' + (o ? avatar(o.user_id, 96, true) : '') + '<h3>' + esc(titleOf(c)) + '</h3><p>' + esc(o ? handleOf(o.user_id) : '') + (o && online.has(o.user_id) ? ', online' : '') + '</p>' +
      (o ? '<div class="row2"><button class="btng sm" data-ia="call">' + ic('phone', 1) + 'Bellen</button><button class="btng sm" data-ia="video">' + ic('video', 1) + 'Videobellen</button></div>' : '') + '</div>';
    s += '<div class="isec"><button class="ibtn bad" data-ia="leave">' + ic('trash') + 'Chat verwijderen</button></div>';
  } else {
    s += '<div class="itop">' + groupAv(c, 96) + '<h3>' + esc(c.name || 'Groep') + '</h3><p>' + l.length + ' leden, gemaakt op ' + new Date(c.created_at).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }) + '</p>' +
      (adm ? '<div class="row2"><button class="btng sm" data-ia="rename">' + ic('edit', 1) + 'Naam</button><button class="btng sm" data-ia="photo">' + ic('cam', 1) + 'Foto</button>' + (c.photo ? '<button class="btng sm" data-ia="nophoto">' + ic('x', 1) + 'Foto weg</button>' : '') + '</div>' : '') + '</div>';
    s += '<div class="isec"><h4>Leden<span class="sp"></span>' + (adm ? '<button data-ia="add">Toevoegen</button>' : '') + '</h4>' + l.map(function (m) {
      var tags = (m.role === 'admin' ? '<span class="tag w">Admin</span>' : '') + (until(m.banned_until) ? '<span class="tag bad">Verbannen ' + esc(fmtUntil(m.banned_until)) + '</span>' : '') + (until(m.muted_until) ? '<span class="tag">Geblokkeerd ' + esc(fmtUntil(m.muted_until)) + '</span>' : '');
      return '<div class="mem">' + avatar(m.user_id, 40, true) + '<div class="t"><b>' + esc(nameOf(m.user_id) + (m.user_id === me.id ? ' (jij)' : '')) + '</b><span>' + esc(handleOf(m.user_id)) + '</span>' + (tags ? '<div class="tags">' + tags + '</div>' : '') + '</div>' +
        (m.user_id === me.id ? '' : adm ? '<button class="ib sm ghost" data-mm="' + m.user_id + '" title="Beheren">' + ic('more', 1) + '</button>' : '<button class="ib sm ghost" data-dm="' + m.user_id + '" title="Privé chatten">' + ic('cmt', 1) + '</button>') + '</div>';
    }).join('') + '</div>';
    if (adm) s += '<div class="isec"><p style="margin:0 var(--s8);font-size:var(--t13);color:var(--mut)">Als admin kun je leden blokkeren zodat ze niet kunnen appen, ze een tijd verbannen of uit de groep zetten. Klik op de drie puntjes bij een lid.</p></div>';
    s += '<div class="isec"><button class="ibtn bad" data-ia="leave">' + ic('door') + 'Groep verlaten</button>' + (adm ? '<button class="ibtn bad" data-ia="delete">' + ic('trash') + 'Groep verwijderen voor iedereen</button>' : '') + '</div>';
  }
  $('infoP').innerHTML = s;
}
$('infoP').addEventListener('click', async function (e) {
  var dm = e.target.closest('[data-dm]'); if (dm) return openDirect(dm.dataset.dm);
  var mm = e.target.closest('[data-mm]'); if (mm) return memberMenu(mm, mm.dataset.mm);
  var a = e.target.closest('[data-ia]'); if (!a) return; var c = chat(cur), act = a.dataset.ia;
  if (act === 'close') { $('infoP').classList.add('hidden'); return; }
  if (act === 'call' || act === 'video') return startCall(cur, act === 'call' ? 'audio' : 'video');
  if (act === 'rename') { var n = await promptBox('Groep hernoemen', 'Nieuwe naam', c.name || '', 'Bewaar naam'); if (!n || !n.trim()) return; var r = await sb.from('chats').update({ name: n.trim().slice(0, 60) }).eq('id', c.id); if (r.error) return toast('Hernoemen lukte niet. ' + vertaal(r.error.message)); c.name = n.trim().slice(0, 60); sysMsg(c.id, nameOf(me.id) + ' heeft de groep "' + c.name + '" genoemd'); renderInfo(); renderHeader(); renderLists(); }
  if (act === 'add') openGroupModal('add');
  if (act === 'photo') $('photoIn').click();
  if (act === 'nophoto') { var r2 = await sb.from('chats').update({ photo: null }).eq('id', c.id); if (r2.error) return toast(vertaal(r2.error.message)); c.photo = null; sysMsg(c.id, nameOf(me.id) + ' heeft de groepsfoto weggehaald'); renderInfo(); renderHeader(); renderLists(); }
  if (act === 'leave') {
    if (!(await confirmBox(c.is_group ? 'Groep verlaten?' : 'Chat verwijderen?', c.is_group ? 'Je ziet de berichten van ' + titleOf(c) + ' daarna niet meer.' : 'De chat verdwijnt bij jou. ' + titleOf(c) + ' kan de berichten nog wel zien.', c.is_group ? 'Verlaat groep' : 'Verwijder chat', true))) return;
    var id = c.id; if (c.is_group) await sysMsg(id, nameOf(me.id) + ' heeft de groep verlaten');
    var r3 = await sb.rpc('chat_leave', { c: id }); if (r3.error) return toast(vertaal(r3.error.message)); chats = chats.filter(function (x) { return x.id !== id; }); delete msgs[id]; closeChat();
  }
  if (act === 'delete') { if (!(await confirmBox('Groep verwijderen?', 'De groep "' + c.name + '" en alle berichten verdwijnen voor iedereen. Dit kun je niet ongedaan maken.', 'Verwijder groep', true))) return; var r4 = await sb.from('chats').delete().eq('id', c.id); if (r4.error) return toast(vertaal(r4.error.message)); chats = chats.filter(function (x) { return x.id !== c.id; }); closeChat(); toast('Groep verwijderd'); }
});
$('photoIn').onchange = async function (e) {
  var f = e.target.files[0]; e.target.value = ''; var c = chat(cur); if (!f || !c || !isAdmin(c.id)) return;
  var img; try { img = await squareImage(f, 400); } catch (x) { return toast('Deze foto kan jimchat niet lezen. Kies een andere.'); }
  var path = c.id + '/groepsfoto-' + Date.now().toString(36) + '.jpg';
  var up = await sb.storage.from(CHAT_BUCKET).upload(path, img.blob, { contentType: 'image/jpeg', upsert: false });
  if (up.error) return toast('Uploaden lukte niet. Probeer het opnieuw.');
  var url = sb.storage.from(CHAT_BUCKET).getPublicUrl(path).data.publicUrl;
  var r = await sb.from('chats').update({ photo: url }).eq('id', c.id); if (r.error) return toast('Opslaan lukte niet. Probeer het opnieuw.');
  c.photo = url; sysMsg(c.id, nameOf(me.id) + ' heeft de groepsfoto veranderd'); renderInfo(); renderHeader(); renderLists(); toast('Groepsfoto aangepast');
};
async function sysMsg(chatId, text, file) { var row = { chat_id: chatId, user_id: me.id, body: text.slice(0, 4000), kind: 'system' }; if (file) row.file = file; var r = await sb.from('chat_messages').insert(row).select('*').single(); if (r.data) addMsg(r.data); }
function memberMenu(anchor, uid) {
  var m = (members[cur] || []).find(function (r) { return r.user_id === uid; }); if (!m) return;
  popMenu(anchor, [
    { t: 'Privé chatten', ic: 'cmt', fn: function () { openDirect(uid); } }, '-',
    until(m.muted_until) ? { t: 'Blokkade opheffen', ic: 'check', fn: function () { setMember(uid, { muted_until: null }, nameOf(uid) + ' mag weer berichten sturen'); } } : { t: 'Blokkeren, mag niet appen', ic: 'micoff', fn: function () { askDur('mute', uid); } },
    until(m.banned_until) ? { t: 'Ban opheffen', ic: 'restore', fn: function () { setMember(uid, { banned_until: null }, nameOf(uid) + ' is niet meer verbannen'); } } : { t: 'Een tijd verbannen', ic: 'clock', fn: function () { askDur('ban', uid); } },
    m.role !== 'admin' ? { t: 'Admin maken', ic: 'star', fn: function () { setMember(uid, { role: 'admin' }, nameOf(uid) + ' is nu admin'); } } : { t: 'Admin afnemen', ic: 'star', fn: function () { setMember(uid, { role: 'member' }, nameOf(uid) + ' is geen admin meer'); } }, '-',
    { t: 'Uit de groep zetten', ic: 'door', bad: true, fn: function () { kick(uid); } }
  ]);
}
async function setMember(uid, patch, text) {
  var id = cur, r = await sb.from('chat_members').update(patch).eq('chat_id', id).eq('user_id', uid);
  if (r.error) return toast('Dat lukte niet. ' + vertaal(r.error.message));
  var row = (members[id] || []).find(function (x) { return x.user_id === uid; }); if (row) Object.assign(row, patch);
  if (text) await sysMsg(id, text); renderInfo(); renderHeader();
}
async function kick(uid) {
  if (!(await confirmBox(nameOf(uid) + ' uit de groep zetten?', 'Diegene kan de groep daarna niet meer zien. Je kunt hem of haar later opnieuw toevoegen.', 'Zet uit de groep', true))) return;
  var id = cur; await sysMsg(id, nameOf(uid) + ' is door ' + nameOf(me.id) + ' uit de groep gezet');
  var r = await sb.from('chat_members').delete().eq('chat_id', id).eq('user_id', uid);
  if (r.error) return toast('Dat lukte niet. ' + vertaal(r.error.message));
  members[id] = (members[id] || []).filter(function (x) { return x.user_id !== uid; }); renderInfo(); renderHeader();
}
var DUR = { mute: [['15 minuten', 15], ['1 uur', 60], ['1 dag', 1440], ['1 week', 10080], ['Tot ik het ophef', -1]], ban: [['1 uur', 60], ['1 dag', 1440], ['3 dagen', 4320], ['1 week', 10080], ['30 dagen', 43200]] };
function askDur(kind, uid) {
  modal('<h2>' + (kind === 'mute' ? 'Blokkeren: ' : 'Verbannen: ') + esc(nameOf(uid)) + '</h2><p>' + (kind === 'mute' ? 'Diegene kan de groep nog lezen, maar geen berichten sturen. Hoe lang?' : 'Diegene kan de groep niet meer lezen of erin appen tot de tijd voorbij is. Hoe lang?') + '</p><div class="durs">' +
    DUR[kind].map(function (d, i) { return '<button data-i="' + i + '"' + (d[1] < 0 ? ' class="wide"' : '') + '>' + d[0] + '</button>'; }).join('') + (kind === 'ban' ? '<button class="wide bad" data-kick>Helemaal uit de groep zetten</button>' : '') + '</div><div class="foot"><button class="btng" data-close>Annuleren</button></div>', function (m, close) {
    m.querySelector('.durs').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return; close();
      if (b.hasAttribute('data-kick')) return kick(uid);
      var d = DUR[kind][+b.dataset.i], t = d[1] < 0 ? '9999-12-31T00:00:00Z' : new Date(now() + d[1] * 60000).toISOString();
      if (kind === 'mute') setMember(uid, { muted_until: t }, nameOf(uid) + ' is geblokkeerd en kan ' + (d[1] < 0 ? 'voorlopig' : d[0]) + ' niet appen');
      else setMember(uid, { banned_until: t }, nameOf(uid) + ' is ' + d[0] + ' verbannen');
    };
  });
}

/* ---------- nieuwe groep / leden toevoegen ---------- */
$('newGroup').onclick = function () { openGroupModal('new'); };
function openGroupModal(mode) {
  var picked = [], list = [], c = chat(cur);
  modal('<h2>' + (mode === 'add' ? 'Leden toevoegen' : 'Nieuwe groep') + '</h2><p>' + (mode === 'add' ? 'Kies wie je wilt toevoegen aan ' + esc(titleOf(c)) + '.' : 'Geef je groep een naam en kies wie erin komt. Jij wordt de admin.') + '</p>' +
    (mode === 'add' ? '' : '<input class="inp" data-n maxlength="60" placeholder="Naam van de groep">') +
    '<div class="picks" data-p></div><div class="srch">' + ic('srch') + '<input data-q placeholder="Zoek mensen" autocomplete="off"></div><div class="list" data-l>' + skel(3) + '</div>' +
    '<div class="foot"><button class="btng" data-close>Annuleren</button><button class="btnw" data-ok>' + (mode === 'add' ? 'Voeg toe' : 'Maak groep') + '</button></div>', function (m, close) {
    var q = m.querySelector('[data-q]'), l = m.querySelector('[data-l]'), pk = m.querySelector('[data-p]'), t = null;
    var inGroup = mode === 'add' ? (members[cur] || []).map(function (x) { return x.user_id; }) : [];
    function drawPicks() { pk.innerHTML = picked.map(function (id) { return '<button data-un="' + id + '">' + esc(nameOf(id)) + ic('x', 1) + '</button>'; }).join(''); }
    async function draw() {
      list = (await searchPeople(q.value.trim().toLowerCase(), 40)).filter(function (p) { return inGroup.indexOf(p.id) < 0; });
      l.innerHTML = list.length ? list.map(function (p, i) { return '<button class="it' + (picked.indexOf(p.id) >= 0 ? ' pk' : '') + '" data-i="' + i + '">' + avatar(p.id, 40) + '<div class="m"><b>' + esc(nameOf(p.id)) + '</b><div class="p"><span>' + esc(handleOf(p.id)) + '</span></div></div><span class="ck">' + ic('check', 1) + '</span></button>'; }).join('') : '<div class="state"><p>Niemand gevonden.</p></div>';
    }
    q.oninput = function () { clearTimeout(t); t = setTimeout(draw, 160); };
    l.onclick = function (e) { var b = e.target.closest('[data-i]'); if (!b) return; var id = list[+b.dataset.i].id, i = picked.indexOf(id); if (i >= 0) picked.splice(i, 1); else picked.push(id); b.classList.toggle('pk', i < 0); drawPicks(); };
    pk.onclick = function (e) { var b = e.target.closest('[data-un]'); if (!b) return; picked = picked.filter(function (x) { return x !== b.dataset.un; }); drawPicks(); draw(); };
    m.querySelector('[data-ok]').onclick = async function () {
      var ok = this; ok.disabled = true;
      try {
        if (mode === 'add') {
          if (!picked.length) return toast('Kies eerst iemand');
          var id = cur, r = await sb.from('chat_members').insert(picked.map(function (u) { return { chat_id: id, user_id: u, role: 'member' }; }));
          if (r.error) return toast('Toevoegen lukte niet. ' + vertaal(r.error.message));
          close(); await sysMsg(id, nameOf(me.id) + ' heeft ' + picked.map(nameOf).join(', ') + ' toegevoegd'); await loadChats(); renderInfoIfOpen(); renderHeader(); return;
        }
        var name = m.querySelector('[data-n]').value.trim(); if (!name) { m.querySelector('[data-n]').focus(); return toast('Geef de groep een naam'); }
        var r1 = await sb.from('chats').insert({ is_group: true, name: name.slice(0, 60), created_by: me.id }).select('*').single();
        if (r1.error) return toast('De groep maken lukte niet. ' + vertaal(r1.error.message));
        var g = r1.data, r2 = await sb.from('chat_members').insert([{ chat_id: g.id, user_id: me.id, role: 'admin' }].concat(picked.map(function (u) { return { chat_id: g.id, user_id: u, role: 'member' }; })));
        if (r2.error) { await sb.from('chats').delete().eq('id', g.id); return toast('De groep maken lukte niet. ' + vertaal(r2.error.message)); }
        close(); await loadChats(); await sysMsg(g.id, nameOf(me.id) + ' heeft de groep "' + name + '" gemaakt'); openChat(g.id);
      } finally { ok.disabled = false; }
    };
    draw(); setTimeout(function () { (m.querySelector('[data-n]') || q).focus(); }, 30);
  });
}

/* ---------- live ---------- */
function stopLive() { if (live) sb.removeChannel(live); if (dbch) sb.removeChannel(dbch); if (sigCh) sb.removeChannel(sigCh); live = dbch = sigCh = null; Object.keys(outCh).forEach(function (k) { sb.removeChannel(outCh[k].ch); }); outCh = {}; }
function startLive() {
  stopLive();
  dbch = sb.channel('jimchat-db')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, async function (p) {
      var m = p.new; if (!chat(m.chat_id)) { reloadSoon(); return; }
      await fetchProfiles([m.user_id]);
      if (typing[m.chat_id]) delete typing[m.chat_id][m.user_id];
      if (m.user_id !== me.id && (m.chat_id !== cur || document.hidden) && !(m.kind === 'system' && !(m.file && m.file.call))) { unread[m.chat_id] = (unread[m.chat_id] || 0) + 1; notify(m); ping(); }
      addMsg(m); if (m.kind === 'system') reloadSoon();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_messages' }, function (p) {
      var m = p.new, l = msgs[m.chat_id]; if (!l) return; var i = l.findIndex(function (x) { return x.id === m.id; }); if (i < 0) return; l[i] = m; if (m.chat_id === cur) renderMsgs();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_members' }, function (p) {
      if (p.eventType === 'UPDATE') {
        var r = p.new, l = members[r.chat_id]; if (!l) return reloadSoon();
        var i = l.findIndex(function (x) { return x.user_id === r.user_id; }), old = i >= 0 ? l[i] : null; if (i >= 0) l[i] = r; else l.push(r);
        var changed = old && (old.banned_until !== r.banned_until || old.muted_until !== r.muted_until || old.role !== r.role);
        if (r.user_id === me.id && changed) { reloadSoon(); if (r.chat_id === cur) { msgs[cur] = null; openChat(cur); } }
        else if (changed) { if (r.chat_id === cur) { renderInfoIfOpen(); renderHeader(); } }
        else if (r.chat_id === cur && r.user_id !== me.id) renderMsgs();
      } else if (p.eventType === 'DELETE') {
        var o = p.old || {};
        if (o.user_id === me.id) { var c = chat(o.chat_id); if (c) { chats = chats.filter(function (x) { return x.id !== o.chat_id; }); delete msgs[o.chat_id]; if (cur === o.chat_id) { closeChat(); if (c.is_group) toast('Je zit niet meer in ' + titleOf(c)); } renderLists(); } }
        else if (o.chat_id && members[o.chat_id]) { members[o.chat_id] = members[o.chat_id].filter(function (x) { return x.user_id !== o.user_id; }); if (o.chat_id === cur) { renderHeader(); renderInfoIfOpen(); } renderLists(); }
        else reloadSoon();
      } else reloadSoon();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chats' }, function (p) {
      if (p.eventType === 'DELETE') { var id = (p.old || {}).id; if (chat(id)) { chats = chats.filter(function (x) { return x.id !== id; }); if (cur === id) { closeChat(); toast('Deze groep is verwijderd'); } renderLists(); } return; }
      var c = chat(p.new.id); if (!c) return reloadSoon(); Object.assign(c, p.new); renderLists(); if (cur === c.id) { renderHeader(); renderInfoIfOpen(); }
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles' }, function (p) {
      if (!p.new || !profiles[p.new.id]) return; Object.assign(profiles[p.new.id], p.new); renderLists(); if (cur) { renderHeader(); renderMsgs(); }
    })
    .subscribe();
  live = sb.channel('jimchat-live', { config: { presence: { key: me.id } } });
  live.on('presence', { event: 'sync' }, function () { online = new Set(Object.keys(live.presenceState())); renderLists(); if (cur) { renderHeader(); renderInfoIfOpen(); } })
    .on('broadcast', { event: 'typing' }, function (msg) {
      var p = msg.payload; if (!p || p.user === me.id || !chat(p.chat)) return;
      (typing[p.chat] = typing[p.chat] || {})[p.user] = now(); renderLists(); if (p.chat === cur) renderHeader();
      setTimeout(function () { renderLists(); if (cur === p.chat) renderHeader(); }, 4200);
    })
    .subscribe(function (st) { if (st === 'SUBSCRIBED') live.track({ at: new Date().toISOString() }); });
  startSignals();
}
setInterval(function () { if (!me || !cur) return; var r = myRow(cur); if (r && ((r.banned_until && !until(r.banned_until) && !$('bannedView').classList.contains('hidden')) || (r.muted_until && !until(r.muted_until) && !$('blocked').classList.contains('hidden')))) openChat(cur); }, 15000);
function notify(m) {
  if (!notifOn() || !document.hidden || m.kind === 'system') return;
  var c = chat(m.chat_id); try { var n = new Notification(c && c.is_group ? titleOf(c) : nameOf(m.user_id), { body: (c && c.is_group ? nameOf(m.user_id) + ': ' : '') + clean(m.body).slice(0, 120), tag: m.chat_id, icon: LOGO }); n.onclick = function () { focus(); openChat(m.chat_id); n.close(); }; } catch (e) {}
}
var actx = null;
function tone(seq, vol) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); var t = actx.currentTime; seq.forEach(function (s) { var o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = s[0]; g.gain.setValueAtTime(0, t + s[1]); g.gain.linearRampToValueAtTime(vol || .12, t + s[1] + .01); g.gain.exponentialRampToValueAtTime(.001, t + s[1] + (s[2] || .18)); o.connect(g).connect(actx.destination); o.start(t + s[1]); o.stop(t + s[1] + (s[2] || .18) + .02); }); } catch (e) {} }
function ping() { if (soundOn()) tone([[880, 0], [1320, .09]]); }
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { closePop(); if (!document.querySelector('.ov') && !$('infoP').classList.contains('hidden')) $('infoP').classList.add('hidden'); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && me) { e.preventDefault(); setTab('chats'); $('search').focus(); }
});

/* jimchat 2 - deel 4: bellen en videobellen (WebRTC, 1 op 1) */
var sigCh = null, outCh = {}, call = null;
var RTC_CFG = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] };
var CALL_STATUS = { done: 'Gesprek', missed: 'Niet opgenomen', declined: 'Geweigerd', busy: 'In gesprek', failed: 'Mislukt' };

function startSignals() {
  sigCh = sb.channel('jcc-' + me.id, { config: { broadcast: { self: false } } });
  sigCh.on('broadcast', { event: 'sig' }, function (msg) { onSig(msg.payload || {}); }).subscribe();
}
function chanFor(uid) {
  if (outCh[uid]) return outCh[uid].ready;
  var ch = sb.channel('jcc-' + uid, { config: { broadcast: { self: false } } });
  var ready = new Promise(function (res) { var done = false; ch.subscribe(function (st) { if (st === 'SUBSCRIBED' && !done) { done = true; res(ch); } }); setTimeout(function () { if (!done) { done = true; res(ch); } }, 4000); });
  outCh[uid] = { ch: ch, ready: ready }; return ready;
}
async function sig(uid, payload) { var full = Object.assign({ from: me.id, id: call ? call.id : payload.id }, payload); var ch = await chanFor(uid); ch.send({ type: 'broadcast', event: 'sig', payload: full }); }

async function getMedia(type) {
  if (!navigator.mediaDevices || !window.RTCPeerConnection) { toast('Je browser kan niet bellen. Probeer Chrome, Edge of Safari.'); return null; }
  try { return await navigator.mediaDevices.getUserMedia({ audio: true, video: type === 'video' ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false }); }
  catch (e) { toast(type === 'video' ? 'jimchat mag je camera of microfoon niet gebruiken. Geef toestemming in je browser.' : 'jimchat mag je microfoon niet gebruiken. Geef toestemming in je browser.'); return null; }
}
async function startCall(chatId, type) {
  if (call) return toast('Je bent al aan het bellen');
  var c = chat(chatId); if (!c) return;
  if (c.is_group) return toast('Bellen kan voor nu alleen in privéchats');
  var o = others(chatId)[0]; if (!o) return toast('Er zit niemand anders in deze chat');
  var stream = await getMedia(type); if (!stream) return;
  call = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), chat: chatId, peer: o.user_id, type: type, dir: 'out', state: 'ring', local: stream, ice: [] };
  renderCall(); ringOut();
  await sig(o.user_id, { t: 'ring', chat: chatId, type: type });
  call && (call.to = setTimeout(function () { if (call && call.state === 'ring') { sig(call.peer, { t: 'cancel' }); endCall('missed', true); toast(nameOf(o.user_id) + ' neemt niet op'); } }, 35000));
}
async function onSig(p) {
  if (!p.t || p.from === me.id) return;
  if (p.t === 'ring') {
    if (call) { sig(p.from, { t: 'busy', id: p.id }); return; }
    await fetchProfiles([p.from]); if (!chat(p.chat)) await loadChats();
    call = { id: p.id, chat: p.chat, peer: p.from, type: p.type === 'video' ? 'video' : 'audio', dir: 'in', state: 'ring', ice: [] };
    renderCall(); ringIn();
    if (document.hidden && notifOn()) { try { var n = new Notification(nameOf(p.from) + ' belt je', { body: call.type === 'video' ? 'Inkomend videogesprek' : 'Inkomend gesprek', tag: 'call', icon: LOGO }); n.onclick = function () { focus(); n.close(); }; } catch (e) {} }
    call.to = setTimeout(function () { if (call && call.state === 'ring' && call.dir === 'in') { closeCall(); toast('Gemiste oproep van ' + nameOf(p.from)); } }, 40000);
    return;
  }
  if (!call || p.id !== call.id || p.from !== call.peer) return;
  if (p.t === 'cancel') { var who = call.peer; closeCall(); toast('Gemiste oproep van ' + nameOf(who)); return; }
  if (p.t === 'busy') { toast(nameOf(call.peer) + ' is al in gesprek'); endCall('busy', true); return; }
  if (p.t === 'decline') { toast(nameOf(call.peer) + ' kan nu niet opnemen'); endCall('declined', true); return; }
  if (p.t === 'end') { endCall(call.state === 'live' ? 'done' : 'failed', true); return; }
  if (p.t === 'accept' && call.dir === 'out') {
    clearTimeout(call.to); stopRing(); call.state = 'connecting'; renderCall(); makePC();
    var offer = await call.pc.createOffer(); await call.pc.setLocalDescription(offer);
    sig(call.peer, { t: 'offer', sdp: call.pc.localDescription.toJSON ? call.pc.localDescription.toJSON() : call.pc.localDescription });
    return;
  }
  if (p.t === 'offer' && call.dir === 'in' && call.pc) {
    await call.pc.setRemoteDescription(p.sdp); flushIce();
    var ans = await call.pc.createAnswer(); await call.pc.setLocalDescription(ans);
    sig(call.peer, { t: 'answer', sdp: call.pc.localDescription.toJSON ? call.pc.localDescription.toJSON() : call.pc.localDescription });
    return;
  }
  if (p.t === 'answer' && call.dir === 'out' && call.pc) { await call.pc.setRemoteDescription(p.sdp); flushIce(); return; }
  if (p.t === 'ice' && p.c) { if (call.pc && call.pc.remoteDescription) { try { await call.pc.addIceCandidate(p.c); } catch (e) {} } else call.ice.push(p.c); }
}
function flushIce() { var l = call.ice; call.ice = []; l.forEach(function (c) { call.pc.addIceCandidate(c).catch(function () {}); }); }
function makePC() {
  var pc = new RTCPeerConnection(RTC_CFG); call.pc = pc;
  call.local.getTracks().forEach(function (t) { pc.addTrack(t, call.local); });
  pc.onicecandidate = function (e) { if (e.candidate && call) sig(call.peer, { t: 'ice', c: e.candidate.toJSON() }); };
  pc.ontrack = function (e) { if (!call) return; call.remote = e.streams[0]; attachMedia(); };
  pc.onconnectionstatechange = function () {
    if (!call || call.pc !== pc) return;
    if (pc.connectionState === 'connected' && call.state !== 'live') { call.state = 'live'; call.t0 = now(); renderCall(); call.tick = setInterval(renderCallSub, 1000); }
    if (pc.connectionState === 'failed') { toast('De verbinding lukte niet. Op sommige netwerken, zoals op school, werkt bellen niet.'); sig(call.peer, { t: 'end' }); endCall(call.state === 'live' ? 'done' : 'failed', true); }
    if (pc.connectionState === 'disconnected') { setTimeout(function () { if (call && call.pc === pc && pc.connectionState === 'disconnected') { sig(call.peer, { t: 'end' }); endCall('done', true); } }, 6000); }
  };
}
async function acceptCall() {
  if (!call || call.dir !== 'in') return;
  clearTimeout(call.to); stopRing();
  var s = await getMedia(call.type); if (!call) return;
  if (!s) { sig(call.peer, { t: 'decline' }); closeCall(); return; }
  call.local = s; call.state = 'connecting'; makePC(); renderCall();
  sig(call.peer, { t: 'accept' });
}
function hangUp() {
  if (!call) return;
  if (call.dir === 'in' && call.state === 'ring') { sig(call.peer, { t: 'decline' }); closeCall(); return; }
  if (call.dir === 'out' && call.state === 'ring') { sig(call.peer, { t: 'cancel' }); endCall('missed', true); return; }
  sig(call.peer, { t: 'end' }); endCall(call.state === 'live' ? 'done' : 'failed', true);
}
function endCall(status) {
  if (!call) return; var c = call;
  closeCall();
  if (c.dir === 'out') {
    var dur = c.t0 ? (now() - c.t0) / 1000 : 0, file = { call: { type: c.type, status: status, dur: Math.round(dur), from: me.id, to: c.peer } };
    sysMsg(c.chat, (c.type === 'video' ? 'Videogesprek' : 'Gesprek') + ': ' + (status === 'done' ? fmtDurLong(dur) : CALL_STATUS[status] || 'Mislukt'), file);
  }
}
function closeCall() {
  if (!call) return; var c = call; call = null;
  clearTimeout(c.to); clearInterval(c.tick); stopRing();
  if (c.local) c.local.getTracks().forEach(function (t) { t.stop(); });
  if (c.pc) try { c.pc.close(); } catch (e) {}
  var v = $('callv'); if (v) v.remove();
}
var ringT = null;
function ringOut() { stopRing(); var f = function () { tone([[440, 0, .9], [480, 0, .9]], .05); }; f(); ringT = setInterval(f, 3000); }
function ringIn() { stopRing(); var f = function () { if (soundOn()) tone([[660, 0, .2], [880, .22, .2], [660, .5, .2], [880, .72, .2]], .14); }; f(); ringT = setInterval(f, 2200); }
function stopRing() { clearInterval(ringT); ringT = null; }
function callSubText() {
  if (!call) return '';
  if (call.state === 'ring') return call.dir === 'out' ? 'Bellen...' : (call.type === 'video' ? 'Inkomend videogesprek' : 'Inkomend gesprek');
  if (call.state === 'connecting') return 'Verbinden...';
  return fmtDur((now() - call.t0) / 1000);
}
function renderCallSub() { var s = document.querySelector('#callv [data-sub]'); if (s) s.textContent = callSubText(); }
function renderCall() {
  if (!call) return; var v = $('callv'); if (!v) { v = h('div', 'callv'); v.id = 'callv'; document.body.appendChild(v); }
  var vid = call.type === 'video', ringingIn = call.dir === 'in' && call.state === 'ring';
  v.className = 'callv' + (vid ? ' vid' : '') + (call.state === 'live' ? ' live' : '');
  var ctr = ringingIn
    ? '<button class="end" data-c="hang" title="Weigeren">' + ic('hang') + '</button><button class="yes" data-c="accept" title="Opnemen">' + ic(vid ? 'video' : 'phone') + '</button>'
    : '<button data-c="mic" class="' + (call.muted ? 'off' : '') + '" title="' + (call.muted ? 'Microfoon aan' : 'Microfoon uit') + '">' + ic(call.muted ? 'micoff' : 'mic') + '</button>' +
      (vid ? '<button data-c="cam" class="' + (call.camOff ? 'off' : '') + '" title="' + (call.camOff ? 'Camera aan' : 'Camera uit') + '">' + ic(call.camOff ? 'vidoff' : 'video') + '</button>' : '') +
      '<button class="end" data-c="hang" title="Ophangen">' + ic('hang') + '</button>';
  v.innerHTML = (vid ? '<video class="rv" autoplay playsinline></video><video class="lv" autoplay playsinline muted></video>' : '<audio class="ra" autoplay></audio>') +
    '<div class="who">' + avatar(call.peer, 96) + '<h2>' + esc(nameOf(call.peer)) + '</h2><p data-sub>' + esc(callSubText()) + '</p></div><div class="ctrls glass">' + ctr + '</div>';
  attachMedia();
  v.onclick = function (e) {
    var b = e.target.closest('[data-c]'); if (!b || !call) return; var a = b.dataset.c;
    if (a === 'accept') acceptCall();
    if (a === 'hang') hangUp();
    if (a === 'mic') { call.muted = !call.muted; call.local.getAudioTracks().forEach(function (t) { t.enabled = !call.muted; }); renderCall(); }
    if (a === 'cam') { call.camOff = !call.camOff; call.local.getVideoTracks().forEach(function (t) { t.enabled = !call.camOff; }); renderCall(); }
  };
}
function attachMedia() {
  var v = $('callv'); if (!v || !call) return;
  var rv = v.querySelector('.rv') || v.querySelector('.ra'), lv = v.querySelector('.lv');
  if (rv && call.remote && rv.srcObject !== call.remote) { rv.srcObject = call.remote; rv.play && rv.play().catch(function () {}); }
  if (lv && call.local && lv.srcObject !== call.local) { lv.srcObject = call.local; lv.dataset.on = '1'; }
}
window.addEventListener('beforeunload', function () { if (call) { sig(call.peer, { t: call.state === 'ring' && call.dir === 'out' ? 'cancel' : call.dir === 'in' && call.state === 'ring' ? 'decline' : 'end' }); } });

init();
