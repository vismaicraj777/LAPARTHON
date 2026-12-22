'use strict';
const $ = (s) => document.querySelector(s),
  game = $('#game'),
  dialog = $('#dialog');
const key = 'reality.protocol.v1',
  levels = ['Easy', 'Medium', 'Advanced'],
  modes = ['Easy', 'Medium', 'Advanced'];
const main = CASES.filter((c) => !c.bonus),
  extras = CASES.filter((c) => c.bonus);
const fresh = () => ({
  records: {},
  started: false,
  streak: 0,
  bestStreak: 0,
  badges: [],
  mode: 0,
  timed: false,
  sfx: true,
  music: true,
  anim: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  size: 100,
  volume: 0.8,
  run: null,
  days: {},
  endings: [],
});
let S = fresh(),
  blocked = false;
try {
  let obj = JSON.parse(localStorage.getItem(key));
  if (obj && obj.records) Object.assign(S, obj);
} catch {
  blocked = true;
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(S));
  } catch {
    blocked = true;
  }
}
const enc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const shuffle = (a) => {
  let b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const pad = (v) => String(v).padStart(2, '0'),
  byId = (id) => CASES.find((c) => c.id === id),
  done = (c) => S.records[c.id],
  cleared = (c) => done(c)?.correct;
const zoneFiles = (z) => main.filter((c) => c.zone === z),
  count = (z) => zoneFiles(z).filter(done).length,
  complete = (z) => count(z) === zoneFiles(z).length,
  openZone = (z) => !z || complete(z - 1);
const cores = () => ZONES.filter((_, z) => complete(z)).length,
  total = () => Object.values(S.records).reduce((a, r) => a + r.best, 0),
  rating = () => Object.values(S.records).reduce((a, r) => a + r.stars, 0);
const badgeInfo = {
  first: ['First step', 'Finish a file'],
  eye: ['Eagle eye', 'Read every clue in one case'],
  source: ['Source seeker', 'Trace an original and back a correct verdict'],
  voice: ['Voice guardian', 'Finish the Voice Vault'],
  context: ['Context master', 'Catch a misleading caption'],
  think: ['Critical thinker', 'Recognize a gap in the evidence'],
  restore: ['Reality restored', 'Recover all five cores'],
};
const nowDay = () => new Date().toLocaleDateString('sv-SE'),
  daily = () => main.slice(0, 20)[Math.floor(Date.parse(nowDay()) / 86400000) % 20];
let page = 'boot',
  zone = 0,
  run = S.run,
  out = null,
  dialogPage = '',
  lastTick = 0,
  toastTimer,
  bootTimer,
  escapeTimer;
const current = () => byId(run?.id);
if (run && !current()) run = S.run = null;
const btn = (act, label, ic = '', cl = '', attr = '') =>
  '<button type="button" class="' +
  cl +
  '" data-act="' +
  act +
  '" ' +
  attr +
  '>' +
  (ic ? icon(ic) : '') +
  (label ? '<span>' + label + '</span>' : '') +
  '</button>';
const square = (act, title, ic) =>
  btn(act, '', ic, 'square', 'aria-label="' + title + '" title="' + title + '"');
const prime = (act, label, ic = 'start', attr = '') => btn(act, label, ic, 'primary', attr);
const meter = (n, m = 5) =>
  '<div class="meter" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="' +
  m +
  '" aria-valuenow="' +
  n +
  '"><i style="width:' +
  (100 * n) / m +
  '%"></i></div>';
const tag = (t) => '<div class="tag">' + t + '</div>',
  actions = (...items) => '<div class="actions">' + items.join('') + '</div>';
const bars = () => '<i class="bars"></i>';
function toast(text) {
  $('#live').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('#live').textContent = ''), 3000);
}
function prefs() {
  document.documentElement.style.fontSize = S.size + '%';
  document.body.classList.toggle('still', !S.anim);
}
prefs();
$('#dust').innerHTML = Array.from(
  { length: 52 },
  (_, i) =>
    '<i style="left:' +
    Math.random() * 100 +
    '%;top:' +
    Math.random() * 103 +
    '%;animation-delay:-' +
    Math.random() * 12 +
    's;animation-duration:' +
    (5 + Math.random() * 9) +
    's"></i>',
).join('');
let ac, bed, cycle;
function tone(hz, len = 0.1, volume = 0.04, delay = 0, mus = false) {
  if (!ac || (!S.sfx && !mus)) return;
  let t = ac.currentTime + delay,
    o = ac.createOscillator(),
    v = ac.createGain();
  o.type = mus ? 'sine' : 'triangle';
  o.frequency.value = hz;
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(volume, t + (mus ? len * 0.24 : 0.012));
  v.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(v);
  v.connect(mus ? bed : ac.destination);
  o.start(t);
  o.stop(t + len + 0.01);
}
function audioInit() {
  try {
    if (!ac) {
      ac = new AudioContext();
      bed = ac.createGain();
      bed.connect(ac.destination);
      let i = 0;
      const phrase = () => {
        if (!S.music) return;
        let n = [110, 82.407, 130.81, 98][i++ % 4];
        [1, 1.5, 2, 3, 4.5].forEach((f, j) => tone(n * f, 6, 0.042 / (1 + j * 0.5), j * 0.19, true));
        [4, 6, 8, 9].forEach((f, j) => tone(n * f, 1.9, 0.013, j * 0.95, true));
      };
      phrase();
      cycle = setInterval(phrase, 4400);
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    bed.gain.setTargetAtTime(
      S.music ? (player() && !player().paused ? 0.08 : 0.55) : 0,
      ac.currentTime,
      0.08,
    );
  } catch {}
}
function stinger(good) {
  (good ? [392, 523, 659, 784] : [330, 294]).forEach((n, i) => tone(n, 0.48, 0.06, i * 0.11));
}
function gameHeader() {
  const tools =
    square(
      'mute',
      S.music || S.sfx ? 'Mute game audio' : 'Enable game audio',
      S.music || S.sfx ? 'sound' : 'mute',
    ) +
    (document.fullscreenEnabled
      ? square(
          'full',
          document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen',
          document.fullscreenElement ? 'exit' : 'full',
        )
      : '');
  if (page === 'menu')
    return (
      '<header><div class="status"><b></b> System online</div><div class="row">' +
      tools +
      '</div></header>'
    );
  return (
    '<header class="hud"><div class="row">' +
    square('home', 'Main menu', 'home') +
    (page !== 'map' ? btn('map', 'Map', 'map', 'short') : '') +
    '<span class="points">' +
    icon('core') +
    cores() +
    '/5 <strong>' +
    total() +
    ' XP</strong></span></div><div class="row">' +
    btn('inventory', 'Inventory', 'bag', 'short') +
    square('stats', 'Statistics and review', 'stats') +
    square('settings', 'Settings', 'settings') +
    '</div></header>'
  );
}
function scene(name, html, bg = 'portal') {
  const oldPlayer = player();
  if (oldPlayer) {
    oldPlayer.ontimeupdate =
      oldPlayer.onpause =
      oldPlayer.onplay =
      oldPlayer.onloadedmetadata =
      oldPlayer.onended =
      oldPlayer.onseeked =
      oldPlayer.onerror =
        null;
    oldPlayer.pause();
  }
  page = name;
  document.body.dataset.page = name;
  document.body.style.setProperty('--accent', ZONES[zone][3]);
  $('#world').style.backgroundImage = 'url(assets/backgrounds/' + bg + '.png)';
  game.innerHTML =
    (['boot', 'escape'].includes(name) ? '' : gameHeader()) +
    '<main id="main" tabindex="-1">' +
    html +
    '</main>';
  $('#main').focus({ preventScroll: true });
  window.scrollTo(0, 0);
  lastTick = Date.now();
  if (ac) audioInit();
}
function boot() {
  if (S.started || !S.anim) return menu();
  scene(
    'boot',
    '<div class="bootlines"><div>SYSTEM BOOTING...</div><div>REALITY DATABASE: <b>CORRUPTED</b></div><div>AUTHENTICITY PROTOCOL: <b>FAILED</b></div><div>SIMULATION STATUS: <b>UNSTABLE</b></div><p>Something has happened to reality. Images can lie. Voices can imitate. Videos can deceive. Even the news can be manipulated.</p></div>' +
      btn('home', 'Skip intro', '', 'skipintro'),
  );
  bootTimer = setTimeout(menu, 5900);
}
function menu() {
  clearTimeout(bootTimer);
  clearTimeout(escapeTimer);
  scene(
    'menu',
    '<section class="splash"><h1><img src="assets/icons/title.svg" alt="REALITY.exe"><span>The Escape Protocol</span></h1><p class="mission">Your mission is to restore reality.<i></i></p><nav aria-label="Main menu">' +
      btn('start', S.started ? 'Resume mission' : 'Start mission', 'start', 'launch') +
      btn('help', 'How to play', 'book') +
      btn('about', 'About the game', 'info') +
      btn('settings', 'Settings', 'settings') +
      '</nav></section><footer><div class="keys"><kbd>' +
      icon('up') +
      '</kbd><kbd>' +
      icon('down') +
      '</kbd>Navigate <kbd>Enter</kbd>Select</div><span class="build">' +
      bars() +
      ' v1.0.0</span></footer>',
  );
  if (blocked) toast('Storage unavailable. Progress will last for this tab only.');
}
function map() {
  zone = 0;
  const n = main.filter(done).length;
  scene(
    'map',
    '<section class="wrap">' +
      tag('Simulation hub  //  ' + n * 4 + '% restored') +
      '<div class="heading"><h2>Zone map</h2>' +
      btn('daily', S.days[nowDay()] ? 'Daily replay' : 'Daily challenge', 'time') +
      '</div><p>Recover a core in each zone to open the escape portal.</p><div class="zones">' +
      ZONES.map(([name, type, _, color, glyph], i) => {
        const unlocked = openZone(i),
          k = count(i);
        return (
          '<button style="--accent:' +
          color +
          '" data-act="zone:' +
          i +
          '" class="zone ' +
          (unlocked ? '' : 'locked') +
          '" ' +
          (!unlocked ? 'disabled' : '') +
          '><div class="zoneimg" style="background-image:url(assets/backgrounds/' +
          i +
          '.png)">' +
          icon(!unlocked ? 'lock' : complete(i) ? 'check' : glyph) +
          '</div><div class="zonebody">' +
          tag('Zone 0' + (i + 1) + '  /  ' + type) +
          '<h3>' +
          name +
          '</h3>' +
          meter(k) +
          '<small>' +
          (unlocked
            ? k + '/5 files  ·  ' + k * 20 + '%'
            : i === 4
              ? 'Recover all 4 cores'
              : 'Finish zone 0' + i) +
          '</small></div></button>'
        );
      }).join('') +
      '</div>' +
      actions(
        run ? prime('resume', 'Resume · ' + current().title) : '',
        cores() === 5 ? prime('portal', 'Escape portal', 'core') : '',
        btn('bonus', 'Hidden files', 'lock'),
        btn('stats', 'Review cases', 'stats'),
        btn('help', 'Field guide', 'book'),
      ) +
      '</section>',
  );
}
function zoneScreen(z) {
  zone = z;
  let [name, type, story] = ZONES[z],
    k = count(z);
  let files = zoneFiles(z);
  if (z < 4)
    files = [
      [0, 2, 1, 4, 3],
      [1, 3, 0, 2, 4],
      [3, 1, 4, 0, 2],
      [2, 0, 4, 1, 3],
    ][z].map((i) => files[i]);
  let list = files
    .map((c, i) =>
      btn(
        'case:' + c.id,
        pad(i + 1) +
          ' &nbsp; ' +
          c.title +
          '<small>' +
          (done(c) ? 'Best ' + done(c).best + ' XP' : levels[c.level]) +
          '</small>',
        done(c) ? 'check' : z === 4 && i > k ? 'lock' : ZONES[c.type][4],
        'file',
        z === 4 && i > k ? 'disabled' : '',
      ),
    )
    .join('');
  scene(
    'zone',
    '<section class="wrap split"><div class="poster" style="background-image:linear-gradient(transparent 36%,#05091bea 93%),url(assets/backgrounds/' +
      z +
      '.png)">' +
      tag('Zone 0' + (z + 1) + ' • ' + type) +
      '<h2>' +
      name +
      '</h2><p>' +
      story +
      '</p>' +
      meter(k) +
      '<small>' +
      k * 20 +
      '% recovered  ·  ' +
      k +
      '/5 files</small></div><div class="panel"><label class="toggle"><input type="checkbox" id="timed" ' +
      (S.timed ? 'checked' : '') +
      '> Optional 90-second timer</label><div class="files">' +
      list +
      '</div>' +
      actions(
        prime('next', k === 5 ? 'Replay a file' : 'Investigate'),
        z === 1 && count(1) > 0 ? btn('bonus', 'Voice booth', 'key') : '',
        z === 4 && k === 5 ? btn('portal', 'Escape', 'core') : '',
      ) +
      '</div></section>',
    z,
  );
}
function pickNext(z) {
  let pool = zoneFiles(z).filter((c) => !done(c));
  if (!pool.length) pool = zoneFiles(z);
  const c =
    z === 4
      ? pool[0]
      : shuffle(pool).sort((a, b) => Math.abs(a.level - S.mode) - Math.abs(b.level - S.mode))[0];
  begin(c.id);
}
function begin(id, kind = 'story', force = false) {
  let c = byId(id);
  if (!c) return;
  if (run && !force) {
    if (run.id === id && run.kind === kind) return resume();
    return popup(
      'Open another file?',
      '<p>This will close your unfinished investigation. Completed cases and best scores stay safe.</p>' +
        actions(prime('replace:' + id + ':' + kind, 'Open file'), btn('close', 'Keep current')),
    );
  }
  zone = c.zone;
  let m = kind === 'daily' ? 1 : S.mode;
  run = S.run = {
    id,
    kind,
    m,
    tab: 0,
    seen: [],
    clues: [],
    hints: 0,
    reason: null,
    choice: null,
    uncertain: null,
    note: done(c)?.note || '',
    time: S.timed ? 90000 : null,
    order: shuffle([0, 1, 2]),
    extra: shuffle([0, 1, 2]),
    variant: (done(c)?.attempts || 0) % 2,
  };
  save();
  resume();
}
function resume() {
  if (!run) return map();
  zone = current().zone;
  const c = current();
  scene(
    'case',
    '<section class="wrap">' +
      tag(
        (run.kind === 'daily'
          ? 'Daily challenge'
          : c.bonus
            ? 'Hidden file'
            : 'Zone 0' + (zone + 1) + '  //  ' + ZONES[zone][0]) +
          '  ·  ' +
          modes[run.m],
      ) +
      '<div class="heading"><h2>' +
      c.title +
      '</h2>' +
      (run.time != null ? '<div id="clock"></div>' : '') +
      '</div><p class="claim">' +
      c.claim +
      '</p><div class="desk"><div class="panel media">' +
      media(c) +
      '</div><section class="panel analysis"><div id="tabs"></div><div id="pane" tabindex="-1"></div><div class="toolrow">' +
      btn('hint', 'Hint', 'hint') +
      '<small id="tokens"></small>' +
      btn('skip', 'Skip') +
      '</div></section></div></section>',
    zone,
  );
  renderTab();
  bindPlayer();
  updateClock();
  if (run.time === 0) finish('timeout');
}
function picture(id, alt) {
  return '<img src="assets/images/' + id + '.png" alt="' + enc(alt) + '">';
}
function media(c) {
  let { type, id, media: a } = c;
  let h = tag(ZONES[type][1] + '  //  ' + id.toUpperCase());
  if (type === 0)
    h +=
      '<button class="photo" data-act="zoom" aria-label="Enlarge photo">' +
      picture(id, a) +
      icon('lens') +
      '</button><p>' +
      a +
      '</p>';
  if (type === 1 || type === 2) {
    let video = type === 2,
      stem = id === 'ba' ? 'bonus' : id;
    h += video
      ? '<video playsinline preload="auto" src="assets/videos/' + id + '.mp4"></video>'
      : '<audio preload="auto" src="assets/audio/' +
        stem +
        '.wav"></audio><div class="wave">' +
        ((typeof PEAKS === 'object' && PEAKS[stem]) || Array(100).fill(0.2))
          .map((p) => '<i style="height:' + Math.max(3, p * 100) + '%"></i>')
          .join('') +
        '</div>';
    h +=
      '<div class="player"><input id="seek" aria-label="Timeline" type="range" value="0" min="0" max="6" step=".001"><div class="row">' +
      square('play', 'Play', 'start') +
      square('replay', 'Replay', 'replay') +
      '<small id="stamp">0:00</small>' +
      icon('sound') +
      '<input type="range" min="0" max="1" step=".05" value="' +
      S.volume +
      '" id="vol" aria-label="Volume"></div></div><small id="mediaerr"></small>';
    if (video)
      h +=
        actions(
          btn('frame:-1', '− Frame'),
          btn('frame:1', '+ Frame'),
          ...[...({ v1: [2.5], v3: [1.5, 3.5], v5: [2, 4] }[id] || [3])].map((t, i) =>
            btn('mark:' + t + ':' + i, t + ' s', 'pin'),
          ),
        ) + '<div id="marker" aria-live="polite"></div>';
    h += '<p>' + tagText(video ? 'Clip description' : 'Transcript') + a + '</p>';
  }
  if (type === 3)
    h +=
      '<article><b>' +
      a[0] +
      '</b><small>' +
      a[1] +
      ' · ' +
      a[2] +
      '</small><h3>' +
      a[3] +
      '</h3>' +
      a[4] +
      '</article>';
  if (type === 4)
    h +=
      '<p>' +
      a +
      '</p>' +
      zoneFiles(4)
        .slice(0, 4)
        .map((item) => btn('recap:' + item.id, item.title, ZONES[item.type][4], 'file'))
        .join('');
  return h + '<small class="fiction">Fictional simulation · Synthetic media and records</small>';
}
function tagText(t) {
  return '<strong class="tag">' + t + '</strong>';
}
function player() {
  return $('video, audio');
}
function updateClock() {
  if ($('#clock')) $('#clock').textContent = Math.ceil(run.time / 1000) + ' s';
}
setInterval(() => {
  let t = Date.now(),
    elapsed = t - lastTick;
  lastTick = t;
  if (page !== 'case' || !run || run.time == null || dialog.open || document.hidden) return;
  let before = run.time;
  run.time = Math.max(0, before - elapsed);
  updateClock();
  if (Math.ceil(before / 1000) !== Math.ceil(run.time / 1000)) save();
  if (!run.time) finish('timeout');
}, 200);
function bindPlayer() {
  const p = player();
  if (!p) return;
  p.volume = S.volume;
  let playBtn = $('[data-act=play]');
  function sync() {
    let playing = !p.paused && !p.ended,
      title = playing ? 'Pause' : 'Play';
    playBtn.innerHTML = icon(playing ? 'pause' : 'start');
    playBtn.setAttribute('aria-label', title);
    playBtn.title = title;
    if (ac) audioInit();
  }
  function time() {
    if (!p.isConnected) return;
    let n = p.currentTime,
      l = p.duration || 6;
    $('#seek').max = l;
    $('#seek').value = n;
    $('#stamp').textContent = n.toFixed(2) + ' / ' + l.toFixed(1) + ' s';
    document
      .querySelectorAll('.wave i')
      .forEach((v, i) => v.classList.toggle('played', i / 100 < n / l));
  }
  p.onloadedmetadata = p.ontimeupdate = p.onseeked = time;
  p.onplay = p.onpause = p.onended = sync;
  p.onerror = () => {
    if (p.isConnected && $('#mediaerr'))
      $('#mediaerr').textContent = 'Playback unavailable. Use the text below and evidence cards.';
  };
  if (p.error) p.onerror();
  time();
}
function pinText(entry) {
  run.pins = run.pins || [];
  if (!run.pins.includes(entry)) run.pins.push(entry);
  save();
}
function seek(t) {
  let p = player();
  p.pause();
  p.currentTime = Math.max(0, Math.min(p.duration || 6, t));
}
function play(again) {
  let p = player();
  if (again || p.ended) p.currentTime = 0;
  if (!again && !p.paused) p.pause();
  else
    p.play().catch(() => {
      if (p.isConnected && $('#mediaerr'))
        $('#mediaerr').textContent = 'Playback unavailable. Read the text below.';
    });
}

const tabNames = ['Media', 'Clues', 'Source', 'Context', 'Research notes', 'Submit decision'];
const guides = [
  'Search by image. Compare landmarks, reflections and dates with earlier copies. Cropping can remove useful details.',
  'Verify a speaker through a separate known number. Check the transcript against the actual recording before acting.',
  'Pause on a landmark and look for the full clip. Compare the sound, times and different camera angles.',
  'Use SIFT. Stop, investigate the author, find independent coverage and trace the claim back to the original.',
  'Separate the event from the evidence. A message can be wrong even if we cannot tell who made it.',
];
const doubts = [
  'Origin of the voice note',
  'Whether the order closes a lane',
  'Whether there was a rehearsal',
];
function card(s) {
  let [title, text] = s.split('|');
  return '<div class="card">' + tag(title) + '<div>' + text + '</div></div>';
}
function allClues() {
  return current().clues.every((_, i) => run.clues.includes(i));
}
function readCount() {
  return [1, 2, 3].filter((i) => run.seen.includes(i)).length;
}
function hintsHtml() {
  return current()
    .hints.slice(0, run.hints)
    .map((s, i) => card(['Think', 'Investigate', 'Connect the dots'][i] + '|' + s))
    .join('');
}
function renderTab(focus = false) {
  const c = current(),
    t = run.tab,
    read = readCount();
  const labels = LABELS[c.type];
  $('#tabs').innerHTML = tabNames
    .map((v, i) =>
      btn(
        'tab:' + i,
        v,
        run.seen.includes(i) ? 'check' : '',
        t === i ? 'active' : '',
        'aria-pressed="' + (t === i) + '"',
      ),
    )
    .join('');
  $('#tokens').textContent = 3 - run.hints + ' truth tokens';
  let h = '';
  if (!t)
    h =
      tag('Investigation brief') +
      '<p>' +
      guides[c.type] +
      '</p><p>Check at least two evidence tabs. Then choose a verdict and the strongest reason for it.</p>' +
      meter(read, 3) +
      actions(prime('tab:1', 'Inspect clues', 'lens'));
  if (t === 1)
    h =
      tag('Recovered  ' + run.clues.length + ' / ' + c.clues.length) +
      c.clues
        .map((s, i) =>
          run.clues.includes(i)
            ? card('Clue 0' + (i + 1) + '|' + s)
            : btn(
                'reveal:' + i,
                (i === c.clues.length - 1 && i > 0 ? 'Hidden trace' : 'Inspect clue') + ' 0' + (i + 1),
                'lens',
                'file',
              ),
        )
        .join('') +
      actions(btn('tab:2', 'Check source', 'pin'));
  if (t === 2 || t === 3) {
    h = card(t === 2 ? c.source : c.context);
    if (run.m > 0 && t === (run.variant ? 2 : 3)) h += card('Additional report|' + c.noise);
    if (run.m === 2 && t === (run.variant ? 3 : 2))
      h += card(
        'Community feed|' +
          [
            'A popular post cites “' + c.reasons[1] + '” as decisive. It links to no original.',
            'A repost relies on “' + c.reasons[2] + '” and gives no new source.',
          ][run.variant],
      );
    h += actions(
      btn(
        t === 2 ? 'tab:3' : 'tab:5',
        t === 2 ? 'Compare context' : 'Consider verdict',
        t === 2 ? 'book' : 'check',
      ),
    );
  }
  if (t === 4)
    h =
      tag('Your field notes') +
      '<textarea maxlength="1600" aria-label="Your field notes" placeholder="What do the records agree on? What is still missing?">' +
      enc(run.note) +
      '</textarea><small>Saved on this device with the file.</small>' +
      (run.pins || []).map(card).join('') +
      run.clues.map((i) => card('Clue 0' + (i + 1) + '|' + c.clues[i])).join('') +
      [2, 3]
        .filter((i) => run.seen.includes(i))
        .map((i) => card(i === 2 ? c.source : c.context))
        .join('') +
      hintsHtml();
  if (t === 5) {
    if (read < 2)
      h =
        tag('Evidence required') +
        '<p>Open at least two of Clues, Source and Context. Reveal a clue to count that tab.</p>' +
        actions(
          ...[1, 2, 3]
            .filter((i) => !run.seen.includes(i))
            .map((i) => btn('tab:' + i, tabNames[i], 'lens')),
        );
    else {
      const opts = (a, field, order) =>
        order
          .map((i) =>
            btn(
              'pick:' + field + ':' + i,
              a[i],
              run[field] === i ? 'check' : '',
              run[field] === i ? 'selected' : '',
              'aria-pressed="' + (run[field] === i) + '"',
            ),
          )
          .join('');
      h =
        tag('01   /   Your decision') +
        '<div class="opts">' +
        opts(labels, 'choice', [0, 1, 2, 3, 4]) +
        '</div>' +
        tag('02   /   Strongest evidence') +
        '<div class="opts">' +
        opts(c.reasons, 'reason', run.order) +
        '</div>';
      if (c.type === 4)
        h +=
          tag('03   /   What remains uncertain?') +
          '<div class="opts">' +
          opts(doubts, 'uncertain', run.extra) +
          '</div>';
      if (run.m === 2)
        h +=
          tag('Which detail is weakest on its own?') +
          '<div class="opts">' +
          opts(
            [c.reasons[run.variant + 1], c.reasons[0]],
            'weak',
            run.extra.filter((i) => i < 2),
          ) +
          '</div>';
      h += prime('submit', 'Submit decision', 'check', ready() ? '' : 'disabled');
    }
  }
  if (!run.m && t > 0 && t < 4) h += '<p class="note">' + c.hints[0] + '</p>';
  $('#pane').innerHTML = h;
  save();
  if (focus) $('#pane').focus({ preventScroll: true });
}
function ready() {
  return (
    readCount() >= 2 &&
    run.choice != null &&
    run.reason != null &&
    (run.m !== 2 || run.weak != null) &&
    (current().type !== 4 || run.uncertain != null)
  );
}
function see(i) {
  if (!run.seen.includes(i)) run.seen.push(i);
}
function finish(kind) {
  if (!run || page !== 'case' || (kind === 'answer' && !ready())) return;
  const c = current(),
    prev = done(c),
    graded = kind === 'answer',
    valid = graded && c.answer === run.choice;
  const proof =
    graded &&
    run.reason === 0 &&
    (run.m !== 2 || run.weak === 0) &&
    (c.type !== 4 || run.uncertain === 0);
  const careful = valid && proof,
    full = allClues() && readCount() === 3,
    first = !prev,
    was = complete(zone),
    dailyRun = run.kind === 'daily';
  const bonuses = [],
    awards = [];
  const award = (k, n) => {
    if (n) {
      bonuses.push([k, n]);
      return n;
    }
    return 0;
  };
  if (!dailyRun) {
    if (!careful) S.streak = 0;
    else if (!prev?.rigorous) S.streak++;
    S.bestStreak = Math.max(S.bestStreak, S.streak);
  }
  let pts = award(valid ? 'Base' : 'Participation', valid ? c.base : graded ? 25 : 10);
  if (graded) {
    pts +=
      award('Evidence', proof ? 170 : 0) +
      award('Full search', full ? 20 : 0) +
      award('Unused hints', 5 * (3 - run.hints)) +
      award('Critical thinking', careful && c.answer === 4 ? 35 : 0) +
      award('Combo', careful && !dailyRun ? Math.min(Math.max(S.streak - 1, 0), 5) * 5 : 0) +
      award('Difficulty', careful ? run.m * 10 : 0);
  }
  const stars = graded ? 1 + Number(valid) + Number(careful) : 0;
  function unlock(id) {
    if (!S.badges.includes(id)) {
      S.badges.push(id);
      awards.push(badgeInfo[id][0]);
    }
  }
  if (dailyRun) S.days[nowDay()] = Math.max(S.days[nowDay()] || 0, pts);
  else {
    S.records[c.id] = {
      best: Math.max(prev?.best || 0, pts),
      stars: Math.max(prev?.stars || 0, stars),
      correct: !!prev?.correct || valid,
      rigorous: !!prev?.rigorous || careful,
      attempts: (prev?.attempts || 0) + 1,
      choice: run.choice,
      kind,
      note: run.note,
      lastOK: careful,
    };
    unlock('first');
    if (allClues()) unlock('eye');
    if (careful && run.seen.includes(2) && c.answer !== 4) unlock('source');
    if (complete(1)) unlock('voice');
    if (careful && ((c.type < 3 && c.answer === 3) || (c.type === 3 && c.answer === 2)))
      unlock('context');
    if (careful && c.answer === 4) unlock('think');
    if (cores() === 5) unlock('restore');
  }
  out = {
    c,
    kind,
    graded,
    valid,
    proof,
    careful,
    pts,
    bonuses,
    stars,
    awards,
    dailyRun,
    choice: run.choice,
    reason: run.reason,
    old: prev?.best || 0,
    first,
    completed: !dailyRun && !was && complete(zone),
    prior: run,
  };

  run = S.run = null;
  save();
  stinger(valid);
  result();
}
function verdict(c) {
  return c.answer === 4 ? 'Insufficient evidence' : LABELS[c.type][c.answer];
}
function result() {
  let {
    c,
    graded,
    choice,
    reason,
    kind,
    valid,
    proof,
    careful,
    pts,
    bonuses,
    stars,
    awards,
    first,
    dailyRun,
    old,
    completed,
  } = out;
  let heading = !graded
    ? kind === 'skip'
      ? 'Case skipped'
      : 'Time elapsed'
    : valid
      ? 'Investigation successful'
      : 'Investigation incomplete';
  let selected = graded ? LABELS[c.type][choice] : '';
  let intro = '';
  if (choice === 4 && graded)
    intro = valid
      ? 'Holding back was responsible. The key link is missing.'
      : 'It is wise to pause. Here the records go far enough to decide.';
  else if (graded && !valid)
    intro =
      'You chose “' +
      selected +
      '”. ' +
      (c.answer === 4 ? 'That goes beyond the available evidence.' : MISMATCH[c.type][choice]);
  else if (graded)
    intro = careful
      ? 'You connected the right records.'
      : 'Your verdict fits. Check the reasoning below.';
  let prize = dailyRun
    ? 'Daily best · ' + S.days[nowDay()] + ' XP'
    : (first
        ? valid
          ? 'Reality fragment'
          : 'Fragment shard'
        : pts > old
          ? 'New personal best'
          : 'Best kept · ' + old + ' XP') +
      (first && c.zone === 1 && !c.bonus ? '  ·  Voice key' : '') +
      (first && !c.bonus && count(c.zone) === 3 ? '  ·  Memory crystal' : '') +
      (completed ? '  ·  Reality core' : '');
  scene(
    'result',
    '<section class="wrap result ' +
      (valid ? 'win' : 'learn') +
      '"><div class="panel"><div class="rewardicon">' +
      icon(valid ? 'core' : 'fragment') +
      '</div>' +
      tag(c.title) +
      '<h2>' +
      heading +
      '</h2><p>' +
      intro +
      '</p><h3>' +
      verdict(c) +
      '</h3><p>' +
      c.why +
      '</p>' +
      card(
        'Strongest evidence|' +
          c.reasons[0] +
          (graded && !proof
            ? ' · ' +
              (reason !== 0
                ? '“' + c.reasons[reason] + '” cannot settle the case.'
                : 'Review what remains unknown and which details carry less weight.')
            : ''),
      ) +
      '<details ' +
      (!graded ? 'open' : '') +
      '><summary>Review evidence</summary>' +
      card(c.source) +
      card(c.context) +
      c.clues.map((s, i) => card('Clue ' + (i + 1) + '|' + s)).join('') +
      '</details></div><div class="panel prize">' +
      tag('Reward collected') +
      '<div class="stars">' +
      [0, 1, 2]
        .map((i) => '<i class="' + (i < stars ? 'lit' : '') + '">' + icon('star') + '</i>')
        .join('') +
      '</div><h2>' +
      pts +
      ' XP</h2><small>' +
      bonuses.map((b) => b[0] + ' +' + b[1]).join(' · ') +
      '</small><p>' +
      prize +
      '</p>' +
      (!dailyRun
        ? meter(count(zone)) + tag('Zone ' + count(zone) * 20 + '%  ·  Streak ' + S.streak)
        : '<small>Practice keeps a separate score.</small>') +
      awards.map((a) => '<p class="badge">' + icon('badge') + a + '</p>').join('') +
      actions(prime('continue', 'Continue'), btn('retry', 'Replay', 'replay')) +
      '</div></section>',
    zone,
  );
}
function proceed() {
  if (out.dailyRun) return map();
  if (out.c.bonus) return bonus();
  if (out.completed || complete(zone)) return zoneEnd();
  if (!out.first) return zoneScreen(zone);
  pickNext(zone);
}
function zoneEnd() {
  const text = [
    'A face comes into focus. It’s yours, reflected in the vault door.',
    'The echoes fall silent. One clear sound remains, a film projector turning.',
    'Time runs forward again. Headlines pour out of the newsroom.',
    'The last headline won’t fade. Something is happening at Lumen Bay.',
    'Lights ripple across the water. The last core locks into place. Your reflection steps aside.',
  ];
  scene(
    'zoneend',
    '<section class="center panel win"><div class="rewardicon">' +
      icon('core') +
      '</div>' +
      tag('Zone 0' + (zone + 1) + ' complete · Core recovered') +
      '<h2>' +
      ZONES[zone][0] +
      '</h2><p>' +
      text[zone] +
      '</p>' +
      actions(
        zone === 4
          ? prime('portal', 'Activate escape portal', 'core')
          : prime('zone:' + (zone + 1), 'Enter zone 0' + (zone + 2)),
        btn('map', 'Zone map', 'map'),
      ) +
      '</section>',
    zone,
  );
}
function inventory() {
  let n = main.filter(done).length,
    f = main.filter(cleared).length;
  const stuff = [
    [
      'fragment',
      'Reality fragments',
      f + ' full · ' + (n - f) + ' shards',
      'Every file restores one part of the world. Replay to repair shards.',
    ],
    ['key', 'Voice keys', count(1), 'One opens the hidden sound booth.'],
    [
      'crystal',
      'Memory crystals',
      ZONES.filter((_, i) => count(i) >= 3).length,
      'Earn one at three files in a zone. One opens the hidden archive.',
    ],
    ['token', 'Truth tokens', 3 - (run?.hints || 0), 'One per hint. Refill to three each case.'],
    ['core', 'Reality cores', cores() + '/5', 'Complete five zones to power the portal.'],
  ];
  scene(
    'inventory',
    '<section class="wrap"><div class="heading"><h2>Inventory</h2>' +
      btn('bonus', 'Hidden files', 'lock') +
      '</div><div class="split"><div class="panel">' +
      stuff
        .map(
          ([ic, l, n, t]) =>
            '<div class="item">' +
            icon(ic) +
            '<div><strong>' +
            l +
            ' · ' +
            n +
            '</strong><small>' +
            t +
            '</small></div></div>',
        )
        .join('') +
      '</div><div class="panel">' +
      tag('Badges  /  ' + S.badges.length + ' of 7') +
      Object.entries(badgeInfo)
        .map(
          ([k, [l, t]]) =>
            '<div class="item">' +
            icon(S.badges.includes(k) ? 'badge' : 'lock') +
            '<div><strong>' +
            l +
            '</strong><small>' +
            t +
            '</small></div></div>',
        )
        .join('') +
      '</div></div></section>',
  );
}
function bonus() {
  scene(
    'bonus',
    '<section class="center panel">' +
      tag('Secret investigations') +
      '<h2>Hidden files</h2><p>Complete both to unlock a new ending. Revisit the portal to see it.</p>' +
      extras
        .map((c, i) => {
          let ok = i ? count(0) >= 3 : count(1) >= 1;
          return btn(
            'case:' + c.id,
            (i ? 'Memory archive' : 'Sound booth') +
              '<small>' +
              (ok ? c.title : i ? 'Complete 3 image files' : 'Complete 1 voice file') +
              '</small>',
            !ok ? 'lock' : done(c) ? 'check' : i ? 'crystal' : 'key',
            'file',
            ok ? '' : 'disabled',
          );
        })
        .join('') +
      actions(
        btn('inventory', 'Inventory', 'bag'),
        cores() === 5 ? prime('portal', 'Escape portal', 'core') : '',
      ) +
      '</section>',
    1,
  );
}
function stats() {
  let played = CASES.filter(done);
  scene(
    'stats',
    '<section class="wrap">' +
      tag('Personal bests  //  ' + S.endings.length + ' of 4 endings') +
      '<h2>Mission record</h2><p>' +
      total() +
      ' XP  ·  ' +
      rating() +
      ' stars  ·  ' +
      main.filter(cleared).length +
      '/25 correct  ·  Best streak ' +
      S.bestStreak +
      '  ·  Daily best ' +
      (S.days[nowDay()] || 0) +
      ' XP</p>' +
      actions(
        btn('daily', 'Daily challenge', 'time'),
        btn('bonus', 'Hidden files', 'lock'),
        btn('restart', 'Restart game', 'replay'),
      ) +
      '<div class="records">' +
      (played.length
        ? played
            .map((c) =>
              btn(
                'review:' + c.id,
                c.title +
                  '<small>' +
                  done(c).best +
                  ' XP · ' +
                  (done(c).lastOK ? 'Solved' : 'Review') +
                  '</small>',
                ZONES[c.type][4],
                'file',
              ),
            )
            .join('')
        : '<p>Finish a file to see its evidence and replay it here.</p>') +
      '</div></section>',
  );
}
function review(id, recap = false) {
  let c = byId(id),
    r = done(c);
  popup(
    c.title,
    (recap
      ? ''
      : '<p>Last attempt · ' +
        (r.kind === 'answer'
          ? LABELS[c.type][r.choice]
          : r.kind === 'timeout'
            ? 'Time elapsed'
            : 'Skipped') +
        '</p>') +
      '<h3>' +
      verdict(c) +
      '</h3><p>' +
      c.why +
      '</p>' +
      card(c.source) +
      card(c.context) +
      (r?.note ? '<p>Notes · ' + enc(r.note) + '</p>' : '') +
      (recap ? btn('close', 'Return') : prime('case:' + id, 'Replay', 'replay')),
  );
}
function portal() {
  if (cores() < 5) return map();
  scene(
    'escape',
    '<section class="center"><div class="ring">' +
      icon('core') +
      '</div>' +
      tag('5 cores synchronized') +
      '<h2>Exit unlocked</h2>' +
      prime('ending', 'Step through') +
      '</section>',
  );
  stinger(true);
  escapeTimer = setTimeout(ending, S.anim ? 4800 : 800);
}
function ending() {
  clearTimeout(escapeTimer);
  const n = main.filter(cleared).length,
    perfectDoubt = main.filter((c) => c.answer === 4).every((c) => done(c)?.rigorous);
  const i = extras.every(done) ? 3 : perfectDoubt && done(byId('fc')).rigorous ? 2 : n >= 19 ? 0 : 1;
  if (!S.endings.includes(i)) S.endings.push(i);
  save();
  let [name, msg] = [
    [
      'The Restored World',
      'The city holds steady. You found the sources behind its stories, and the people of Lumen Bay can trust the lights again.',
    ],
    [
      'The Partial Escape',
      'You step into daylight. A few windows still flicker in the city behind you. Each case is waiting if you want to return.',
    ],
    [
      'The Critical Thinker',
      'The gate asked you to guess. You named what was missing instead. Beyond the gate, a thousand unanswered questions turn into stars.',
    ],
    [
      'The New Beginning',
      'The two hidden files become coordinates. Beyond the simulation, a green city floats in the clouds. Your next story is yours to write.',
    ],
  ][i];
  scene(
    'ending',
    '<section class="center panel">' +
      tag('Ending 0' + (i + 1) + '  //  ' + n + ' of 25 verified') +
      '<h2>' +
      name +
      '</h2><p>' +
      msg +
      '</p><p>“In a world where seeing is no longer believing, thinking, questioning and verifying become your greatest powers.”</p>' +
      actions(prime('stats', 'Mission record', 'stats'), btn('map', 'Return to map', 'map')) +
      '</section>',
    5,
  );
}

function popup(title, html, mode = '') {
  dialogPage = mode;
  dialog.className = mode;
  dialog.innerHTML = square('close', 'Close', 'close') + '<h2 id="dtitle">' + title + '</h2>' + html;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function settings() {
  popup(
    'Settings',
    ['Sound effects', 'Music', 'Animations']
      .map(
        (v, i) =>
          '<label class="setting">' +
          v +
          '<input type="checkbox" id="' +
          ['sfx', 'music', 'anim'][i] +
          '" ' +
          (S[['sfx', 'music', 'anim'][i]] ? 'checked' : '') +
          '></label>',
      )
      .join('') +
      '<label class="setting">Text size<select id="size">' +
      [100, 112, 125, 140]
        .map(
          (n) => '<option ' + (S.size == n ? 'selected' : '') + ' value="' + n + '">' + n + '%</option>',
        )
        .join('') +
      '</select></label><p class="note">Media clips have their own volume control. All progress is saved in this browser.</p>' +
      actions(
        prime('close', 'Done', 'check'),
        S.started ? btn('restart', 'Restart game', 'replay') : '',
      ),
    'settings',
  );
}
function onStart() {
  if (S.started) return run ? resume() : map();
  popup(
    'Signal recovered',
    tag('Incoming transmission') +
      '<p>You wake up on a rooftop inside a broken simulation. The city below is built from photos, voices, films and news. Someone has scrambled their stories.</p><p>Recover five reality cores to power the gate. Open evidence tabs and choose the strongest reason for your decisions. Even a wrong turn will bring part of the city back.</p><p class="note">All media here is fictional and simulated. Judge what happened inside the story.</p>' +
      prime('enter', 'Enter simulation'),
  );
}
function headerSync() {
  if ($('header')) $('header').outerHTML = gameHeader();
}
function doAction(action) {
  let [act, arg, more] = action.split(':'),
    n = Number(arg);
  let preserve = [
    'hint',
    'settings',
    'about',
    'help',
    'zoom',
    'review',
    'recap',
    'restart',
    'skip',
    'start',
    'tab',
    'reveal',
    'pick',
    'play',
    'replay',
    'frame',
    'mark',
    'spot',
    'mute',
    'full',
  ].includes(act);
  if (!preserve && dialog.open) dialog.close();
  switch (act) {
    case 'close':
      break;
    case 'home':
      menu();
      break;
    case 'start':
      onStart();
      break;
    case 'enter':
      S.started = true;
      save();
      map();
      break;
    case 'help':
      popup(
        'How to play',
        tag('Your mission') +
          '<p>Recover five cores and step through the escape portal. Complete all five files in a zone to open the next. Pick any open file or let Investigate choose one.</p>' +
          card(
            '01  /  Examine|Enlarge a photo and inspect its numbered details. Marked frames and photo finds go to Research notes. Play a clip, scrub the timeline or pause at a pin. Transcripts and descriptions are available.',
          ) +
          card(
            '02  /  Trace|Check at least two evidence tabs. Reveal clues, compare sources and dates, then jot down a note. Each hint spends one of three tokens and 5 possible bonus XP.',
          ) +
          card(
            '03  /  Decide|Choose a verdict and the strongest evidence. Ask for more evidence if the trail runs out. Advanced mode also tests which detail is weak.',
          ) +
          card(
            '04  /  Restore|A correct verdict earns a full fragment. Good reasoning earns extra XP, a third star and a streak. Skips, timeouts and mistakes earn shards and still unlock the next file. Replay to improve.',
          ) +
          '<p>Tab moves between controls. Enter or Space selects. Escape closes a panel or returns to the map. Use the up and down keys on the title menu. The optional timer pauses in dialogs.</p>' +
          prime('close', 'Got it', 'check'),
      );
      break;
    case 'about':
      popup(
        'About the game',
        tag('Reality.exe  //  The Escape Protocol') +
          '<p>In a world where anything can be created, can you still recognize the truth?</p><p>Every person, report, search result and source card is fictional. Illustrations, generated photos, synthesized voices and pixel films play the parts of evidence. “Authentic” describes a file inside the story. This game cannot detect deepfakes.</p>' +
          card(
            'SIFT  /  Mike Caulfield|Stop before sharing. Investigate the creator. Find independent coverage. Trace the report or media to its original context.',
          ) +
          '<p class="note">Verification reading · opens online</p>' +
          [
            'https://www.cisa.gov/sites/default/files/publications/mdm-inauthentic-content-product-english_508.pdf',
            'https://commonslibrary.parliament.uk/research-briefings/cbp-10816/',
            'https://www.csa.gov.sg/alerts-and-advisories/advisories/ad-2024-006/',
            'https://libguides.mnsu.edu/sourcecredibility/lateralreading',
            'https://support.google.com/websearch/answer/14177408?hl=en',
          ]
            .map(
              (url, i) =>
                '<a href="' +
                url +
                '" target="_blank" rel="noopener noreferrer">' +
                [
                  'CISA · Inauthentic content (PDF)',
                  'House of Commons Library · Images and videos',
                  'CSA Singapore · Deepfake advice',
                  'Minnesota State · Lateral reading and SIFT',
                  'Google · About this image',
                ][i] +
                '</a>',
            )
            .join(''),
      );
      break;
    case 'settings':
      settings();
      break;
    case 'mute': {
      let on = !(S.sfx || S.music);
      S.sfx = on;
      S.music = on;
      save();
      audioInit();
      headerSync();
      toast(on ? 'Game audio on' : 'Game audio off');
      break;
    }
    case 'full':
      (document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(() => toast('Fullscreen unavailable'));
      break;
    case 'map':
      map();
      break;
    case 'inventory':
      inventory();
      break;
    case 'stats':
      stats();
      break;
    case 'bonus':
      bonus();
      break;
    case 'daily':
      begin(daily().id, 'daily');
      break;
    case 'review':
      review(arg);
      break;
    case 'recap':
      review(arg, true);
      break;
    case 'zone':
      zoneScreen(n);
      break;
    case 'mode':
      S.mode = n;
      save();
      zoneScreen(zone);
      break;
    case 'next':
      pickNext(zone);
      break;
    case 'case':
      begin(arg);
      break;
    case 'replace':
      begin(arg, more, true);
      break;
    case 'resume':
      resume();
      break;
    case 'hint':
      if (run.hints < 3) run.hints++;
      save();
      renderTab();
      popup(
        'Hint ' + run.hints + ' / 3',
        hintsHtml() +
          '<p class="note">Each hint uses one token and 5 possible bonus XP. Review these hints in Research notes.</p>' +
          actions(btn('close', 'Back to file'), run.hints < 3 ? prime('hint', 'Next hint', 'hint') : ''),
      );
      break;
    case 'tab':
      run.tab = n;
      if (n === 2 || n === 3) see(n);
      renderTab(true);
      break;
    case 'reveal':
      see(1);
      if (!run.clues.includes(n)) run.clues.push(n);
      renderTab(true);
      tone(830, 0.2);
      break;
    case 'pick': {
      let target = document.querySelector('[data-act="' + action + '"]');
      let y = target.getBoundingClientRect().top;
      run[arg] = Number(more);
      renderTab();
      let next = document.querySelector('[data-act="' + action + '"]');
      next.focus({ preventScroll: true });
      window.scrollBy(0, next.getBoundingClientRect().top - y);
      break;
    }
    case 'zoom': {
      const c = current();
      popup(
        c.title,
        '<div class="inspect">' +
          picture(c.id, c.media) +
          DETAILS[c.id]
            .map(([x, y, name], i) =>
              btn(
                'spot:' + i,
                String(i + 1),
                '',
                'spot',
                'style="left:' + x + '%;top:' + y + '%" aria-label="Inspect ' + name + '"',
              ),
            )
            .join('') +
          '</div><div aria-live="polite" id="finding"><p>Select a numbered detail to inspect the scene.</p></div>' +
          btn('close', 'Return to file', 'check'),
        'zoom',
      );
      break;
    }
    case 'spot': {
      const [, , name, info] = DETAILS[current().id][n];
      $('#finding').innerHTML = card(name + '|' + info);
      pinText(name + '|' + info);
      break;
    }
    case 'play':
      play(false);
      break;
    case 'replay':
      play(true);
      break;
    case 'mark': {
      seek(n);
      const line = 'Frame at ' + n + ' s|' + MARKS[current().id][+more];
      $('#marker').innerHTML = card(line);
      pinText(line);
      break;
    }
    case 'frame':
      seek(player().currentTime + n / 24);
      break;
    case 'submit':
      finish('answer');
      break;
    case 'skip':
      popup(
        'Skip this file?',
        '<p>Reveal the evidence and receive participation XP. You can always replay this file.</p>' +
          actions(prime('pass', 'Skip and learn', 'book'), btn('close', 'Keep investigating')),
      );
      break;
    case 'pass':
      finish('skip');
      break;
    case 'retry':
      begin(out.c.id, out.prior.kind);
      break;
    case 'continue':
      proceed();
      break;
    case 'portal':
      portal();
      break;
    case 'ending':
      ending();
      break;
    case 'restart':
      popup(
        'Restart game?',
        '<p>Clear all local progress, notes, badges and personal bests? This cannot be undone. Your settings will stay.</p>' +
          actions(btn('close', 'Cancel'), btn('reset', 'Clear and restart', 'replay')),
      );
      break;
    case 'reset': {
      const { sfx, music, anim, size, volume } = S;
      S = { ...fresh(), sfx, music, anim, size, volume };
      run = out = null;
      save();
      menu();
      break;
    }
  }
}
document.addEventListener('click', (e) => {
  let b = e.target.closest('button[data-act]');
  if (!b || b.disabled) return;
  audioInit();
  tone(575, 0.08, 0.035);
  doAction(b.dataset.act);
});
document.addEventListener('fullscreenchange', headerSync);
document.addEventListener('input', (e) => {
  let x = e.target,
    k = x.id;
  if (k === 'seek') {
    player().currentTime = +x.value;
    return;
  }
  if (k === 'vol') player().volume = S.volume = +x.value;
  if (x.matches('textarea') && run) run.note = x.value;
  if (k === 'size') S.size = +x.value;
  if (['timed', 'sfx', 'music', 'anim'].includes(k)) S[k] = x.checked;
  if (['sfx', 'music', 'anim', 'size'].includes(k)) {
    prefs();
    headerSync();
    audioInit();
    tone(620);
  }
  save();
});
document.addEventListener('keydown', (e) => {
  if (dialog.open) return;
  if (page === 'boot' && ['Enter', 'Escape', ' '].includes(e.key)) {
    e.preventDefault();
    menu();
    return;
  }
  if (page === 'menu') {
    let buttons = Array.from(document.querySelectorAll('nav button')),
      i = buttons.indexOf(document.activeElement);
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      buttons[
        i < 0 ? (e.key === 'ArrowDown' ? 0 : 3) : (i + (e.key === 'ArrowDown' ? 1 : 3)) % 4
      ].focus();
    }
    if (e.key === 'Enter' && !document.activeElement.matches('button')) {
      e.preventDefault();
      buttons[0].click();
    }
  } else if (e.key === 'Escape' && page !== 'escape') {
    e.preventDefault();
    if (page === 'map') menu();
    else map();
  }
});
window.addEventListener('pagehide', save);
boot();
