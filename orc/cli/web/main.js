// The start page of every game: ?seed=7, ?level=low|medium|high. With ?tool it does nothing by itself, and `orc see`
// steps and draws the game through `window.orc`.
import { Game, STEPS, pointed } from './game.js';
import { Host } from './host.js';
import { LEVELS, Player } from './play.js';
import { Sounds, decoded } from './sound.js';
import { Words } from './words.js';

const canvas = document.querySelector('canvas'), stopped = document.querySelector('#stop');
const params = new URLSearchParams(location.search), tool = params.has('tool');
const problems = [];
let running = true, workers = [], sound = null, maker = null;
// A page that holds the whole game in one file (orc publish --one-file) hands out its files and workers itself.
const { get, worker } = globalThis.orcInside ?? { get: (name) => fetch(name), worker: (name) => new Worker(`${name}.js`, { type: 'module' }) };

function note(p) { if (problems.length < 50 && !problems.some((q) => q.kind === p.kind && q.text === p.text && q.line === p.line)) { problems.push(p); if (!tool) console.error(p.text); } }      // a visitor's browser keeps it, and orc publish reads it there
/** Ends the game with a sentence for whoever plays. */
function stop(title, text) {
  if (!running) return;
  running = false;
  document.querySelector('#loading')?.remove();
  coming.sign(false);
  for (const w of workers) w.terminate();
  maker?.terminate();
  sound?.close();
  if (document.pointerLockElement) document.exitPointerLock();
  stopped.hidden = false;
  stopped.querySelector('h1').textContent = title;
  stopped.querySelector('p').textContent = text;
}

async function open() {
  const no = (text) => Object.assign(new Error(text), { kind: 'card' });
  if (!isSecureContext) throw no('Browsers draw such games only from a safe address: one that begins with https, or 127.0.0.1 on your own computer. Open the game under such an address.');
  if (!navigator.gpu) throw no('This browser can’t draw the game: it has no WebGPU. Open the same address in a current Chrome or Edge, or on a Mac in Safari 26 or newer.');
  const adapter = await navigator.gpu.requestAdapter(tool ? { forceFallbackAdapter: true } : { powerPreference: 'high-performance' });
  if (!adapter) throw no(`Your browser finds no graphics card that it may use. First: in its settings, turn hardware acceleration (also called graphics acceleration) on, and start it again.${/Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent) ? ' On Linux, Chrome also needs this: open chrome://flags, set “Unsafe WebGPU Support” and “Vulkan” to Enabled, and start it again.' : ''} If that doesn’t help, bring the graphics driver up to date.`);
  const device = await adapter.requestDevice();
  const answer = await get('game.wasm'), code = answer.ok ? await pieces('game.wasm', answer) : null;
  coming.done.add('game.wasm');
  if (!code) throw Object.assign(new Error('The game itself could not be loaded.'), { kind: 'file' });
  const module = await WebAssembly.compile(code);
  const level = LEVELS[params.get('level')] ?? 1, seed = /^\d+$/.test(params.get('seed') ?? '') ? BigInt(params.get('seed')) : 1n;
  const game = new Game(module, { seed, level });
  document.title = game.about.name;
  const host = new Host(device, canvas, note);
  device.lost.then(({ message, reason }) => { if (reason !== 'destroyed') { note({ kind: 'card', text: `the graphics card was lost: ${message}` }); stop('The graphics card stopped responding', 'Reload the page to go on.'); } });
  return { game, host, module, letters: own(game.about.font), words: new Words(document.querySelector('#words'), { url: imageUrl, note }) };
}
/** What comes over the line before the game begins. Many hosts pack files on the way and then don't say how long they are,
 *  so `orc publish` and `orc open` write the sizes into the page. Without them every file counts the same. */
const coming = {
  sizes: JSON.parse(document.querySelector('#orc-files')?.textContent || 'null'),
  got: new Map(), done: new Set(), wanted: null, news: performance.now(), most: 0,
  heard(name, bytes = 0) { this.news = performance.now(); this.got.set(name, (this.got.get(name) ?? 0) + bytes); },
  /** A word below while the game stands still for a file. It comes only when that takes long enough to be noticed. */
  sign(on) {
    if (on === !!this.shown) return;
    this.shown?.remove();
    this.shown = null;
    if (!on) return;
    this.shown = document.createElement('div');
    this.shown.textContent = 'Loading …';
    this.shown.setAttribute('role', 'status');
    this.shown.style.cssText = 'position:fixed;left:50%;bottom:22%;transform:translateX(-50%);padding:.4em 1.1em;border-radius:.4em;background:#000a;color:#eee;font:600 18px system-ui,sans-serif;pointer-events:none';
    document.body.append(this.shown);
  },
  /** 0 to 1, and never back. Before the game says what it wants, everything in the folder counts. */
  part() {
    const all = this.wanted ? ['game.wasm', ...this.wanted] : this.sizes ? Object.keys(this.sizes).filter((n) => !n.startsWith('assets/engine/')) : ['game.wasm'], known = (n) => this.sizes?.[n] > 0;
    let there = 0, whole = 0;
    // One that isn't in the folder, or is empty, weighs next to nothing and takes nothing from the others.
    for (const n of all) { const size = known(n) ? this.sizes[n] : 1; whole += size; there += this.done.has(n) ? size : known(n) ? Math.min(this.got.get(n) ?? 0, size * 0.99) : 0; }
    return (this.most = Math.max(this.most, (this.wanted || this.sizes ? 1 : 0.1) * there / whole));
  },
};
/** The bytes of an answer, told piece by piece as they arrive. Null when it breaks off. */
async function pieces(name, answer) {
  try {
    if (!answer.body) return new Uint8Array(await answer.arrayBuffer());
    const parts = [], from = answer.body.getReader();
    for (let r; !(r = await from.read()).done;) { parts.push(r.value); coming.heard(name, r.value.length); }
    return new Uint8Array(await new Blob(parts).arrayBuffer());
  } catch { return null; }
}
const address = (path) => `assets/${path.split('/').map(encodeURIComponent).join('/')}`;
const IMAGE_TYPES = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };
const insideUrls = new Map();
/** The address of an asset image for `Words`: direct URL on a host, or a cached blob URL from `orcInside` in a one-file page. */
function imageUrl(path) {
  const addr = address(path);
  if (!globalThis.orcInside) return addr;
  if (insideUrls.has(path)) return insideUrls.get(path);
  const ext = path.slice(path.lastIndexOf('.') + 1);
  const p = get(addr).then((a) => (a?.ok ? a.arrayBuffer() : null)).catch(() => null).then((b) => {
    const u = b ? URL.createObjectURL(new Blob([b], { type: IMAGE_TYPES[ext] ?? 'application/octet-stream' })) : null;
    insideUrls.set(path, u);
    return u;
  });
  insideUrls.set(path, p);
  return p;
}
async function file(path) {
  const name = `assets/${path}`;
  let bytes = null;
  // A line that breaks off for a moment must not end a game: twice more, a little later each time. What isn't there at all isn't asked for again.
  for (let turn = 0; ; turn++) {
    const answer = await get(address(path)).catch(() => null);
    bytes = answer?.ok ? await pieces(name, answer) : null;
    if (bytes || turn === 2 || !running || tool || globalThis.orcInside || (answer && !answer.ok && answer.status < 500)) break;
    await new Promise((done) => { setTimeout(done, 1000 * (turn + 1)); });
  }
  coming.done.add(name);
  coming.heard(name);
  if (bytes) return bytes;
  // A game in one file has only those of the engine's surfaces that orc publish knew of, and it said which it left out.
  if (!(globalThis.orcInside && path.startsWith('engine/'))) note({ kind: 'file', text: `assets/${path} didn't come` });
  return null;
}

/** The game's own letters. Ours stay behind them, and take over when they don't come. */
async function own(font) {
  const bytes = font && await file(font);
  if (!bytes) return;
  try { document.fonts.add(await new FontFace('Own', bytes, { weight: '600' }).load()); } catch { note({ kind: 'file', text: `assets/${font} can't be read as a font` }); }
}

/** A phone or a tablet without a mouse has most likely no keys either. It says so before the game begins and runs its
 *  battery down. Whoever has a keyboard all the same presses a key, and a tap goes on to look. */
async function keyboard({ actions, touch }) {
  if (touch) return;      // the game says that a finger is enough
  const byKeys = actions.some((a) => a.keys.length && !a.keys.some((k) => k.startsWith('Mouse')));
  if (!byKeys || !matchMedia('(any-pointer: coarse)').matches || matchMedia('(any-pointer: fine)').matches) return;
  stopped.hidden = false;
  stopped.querySelector('h1').textContent = 'This game needs a keyboard';
  stopped.querySelector('p').textContent = 'Open the same address on a computer to play it. If you have a keyboard here, press any key. To look at it without playing, tap the screen.';
  await new Promise((done) => { for (const e of ['keydown', 'click']) addEventListener(e, done, { once: true }); });
  if (running) stopped.hidden = true;      // meanwhile the card may be lost, and that has to stay on the page
}

/** The game's sounds, made in a worker of their own that holds nothing up, once the game asks for the first. A click or a key
 *  of any kind lets them begin. A game without any is left alone: no worker, no M. */
function sounds({ game, module }) {
  if (!game.sounds.length) return null;
  const made = new Map(), order = [], files = game.sounds.filter((s) => s.file).map((s) => s.file), bytes = new Map(), unread = [...files];
  // Files come once the game stands, so that it doesn't wait for them, and are there when the first sound is asked for. The waiting page hears nothing
  // of them.
  const fetched = (f) => bytes.get(f) ?? bytes.set(f, get(address(f)).then((a) => (a.ok ? a.arrayBuffer() : null)).catch(() => null).then((b) => { if (!b) note({ kind: 'file', text: `assets/${f} didn't come` }); return b; })).get(f);
  const read = async ({ file: f, loops }) => {
    const b = await fetched(f);
    // as it came it isn't needed any more once every sound of that file has it
    unread.splice(unread.indexOf(f), 1);
    if (!unread.includes(f)) bytes.delete(f);
    if (!b || !globalThis.OfflineAudioContext) return null;
    // a copy, for a file may be two sounds, and decoding takes the bytes away
    try { return { buffer: await decoded(new Uint8Array(b.slice(0)), !loops) }; } catch { note({ kind: 'file', text: `assets/${f} can't be read as a sound` }); return null; }
  };
  const make = (i) => (game.sounds[i].file ? read(game.sounds[i]) : new Promise((done) => {
    made.set(i, done);
    order.push(i);
    if (order.length < game.sounds.length - files.length) return;      // all of them are asked for at once, in the order in which they are wanted
    const w = maker = worker('sound-worker');
    w.onmessage = ({ data }) => { if (data.done) w.terminate(); else made.get(data.i)(data.samples && { samples: data.samples }); };
    w.onerror = (e) => { e.preventDefault(); w.terminate(); };
    w.postMessage({ module, order });
  }));
  const own = game.about.actions.some((a) => a.keys.includes('KeyM')), sign = document.querySelector('#sound');
  let gone = 0;
  const show = () => { sign.textContent = s.off ? 'Sound off (M)' : 'Sound on (M)'; sign.hidden = false; clearTimeout(gone); gone = setTimeout(() => { sign.hidden = true; }, 1500); };
  // If it was turned off another day, nobody should look for the reason.
  const s = new Sounds(game.sounds, make, { keep: !own, used: () => { if (s.off) show(); } });
  // one after the other, or on a slow line forty of them would crowd out the models that come while one plays
  s.fetch = async () => { for (const f of files) await fetched(f); };
  for (const e of ['keydown', 'pointerdown', 'click', 'touchend']) addEventListener(e, () => s.wake(), { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => s.sleep(document.hidden));
  if (!own) addEventListener('keydown', (e) => { if (s.used && e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { s.mute(); show(); } });
  return s;
}

const PAUSE = 1500;      // milliseconds between two pictures
/** A quiet page over everything while the game's files come: its name, and a line for how many are there. */
function curtain(name) {
  const page = document.createElement('div'), title = page.appendChild(document.createElement('div')), track = page.appendChild(document.createElement('div')), line = track.appendChild(document.createElement('div'));
  page.id = 'loading';
  page.setAttribute('role', 'status');
  title.textContent = name;
  page.style.cssText = 'position:fixed;inset:0;display:grid;place-content:center;justify-items:center;gap:18px;padding:16px;text-align:center;background:#07080c;color:#c9ced8;font-size:22px;letter-spacing:.06em';
  track.style.cssText = 'width:min(240px,60vw);height:2px;background:#ffffff1c';
  line.style.cssText = 'height:100%;width:0;background:#c9ced8';
  stopped.before(page);      // whatever stops the game has to be seen over it
  return { name: (text) => { title.textContent = text; }, show: (part) => { line.style.width = `${Math.round(part * 100)}%`; }, end: () => page.remove() };
}
const PATIENCE = 20000;      // milliseconds in which nothing at all arrives; then the game begins with what is there

/** For whoever plays: the game's steps follow the clock here, and only here. */
function live({ game, host, module, letters, words }, cover) {
  // Saved state in localStorage: only in live play and never when a ?seed= is named (tools never enter live()).
  const canSave = !params.has('seed') && game.i.has('orc_save') && game.i.has('orc_load');
  const saveKey = `orc save ${game.about.name}`, MAX_SAVE = 200 * 1024;
  let saved = '', lastSave = performance.now();
  if (canSave) {
    let had = null;
    try { had = localStorage.getItem(saveKey); } catch { /* a private window plays without */ }
    if (typeof had === 'string' && had.length && new TextEncoder().encode(had).byteLength <= MAX_SAVE) {
      game.load(had);
      saved = had;
    }
  }
  const persist = (now = performance.now(), force = false) => {
    if (!canSave || !running) return;
    if (!force && now - lastSave < 1000) return;
    lastSave = now;
    const text = game.save();
    if (!text || text === saved) return;
    if (new TextEncoder().encode(text).byteLength > MAX_SAVE) return;
    try { localStorage.setItem(saveKey, text); saved = text; } catch { /* a private window or full store plays without */ }
  };
  addEventListener('pagehide', () => persist(performance.now(), true));
  const keys = new Set(), taps = new Set(), { actions, mouse, even, touch } = game.about;
  const known = new Set(actions.flatMap((a) => a.keys));
  // G changes how rich the picture is, unless the game has a use for G itself: the one that eases itself, or always the richest.
  if (!known.has('KeyG')) addEventListener('keydown', (e) => {
    if (e.code !== 'KeyG' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const to = new URL(location.href);
    if (to.searchParams.get('level') === 'high') to.searchParams.delete('level'); else to.searchParams.set('level', 'high');
    location.replace(to);
  });
  const look = [0, 0], point = [0, 0];
  let wheel = 0;
  const down = (code) => { keys.add(code); taps.add(code); }, up = (code) => keys.delete(code), none = () => { keys.clear(); taps.clear(); };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !known.has(e.code)) return;
    e.preventDefault();
    if (!e.repeat) down(e.code);
  });
  addEventListener('keyup', (e) => up(e.code));
  addEventListener('blur', none);
  const aim = (e) => { [point[0], point[1]] = pointed(e.clientX, e.clientY, innerWidth, innerHeight, even); };
  // In a game that can be played with one finger only the first one counts, and until it goes up nothing else, not even a mouse.
  let finger = null;
  const another = (e) => touch && (finger ? e.pointerId !== finger.pointerId : !e.isPrimary);
  // With a second mouse button a browser tells of no new pointerdown, and of pointerup only when the last one goes up. So a mouse is
  // told by its own events, and fingers and pens by the pointer's.
  const mice = (e) => e.pointerType === 'mouse';
  // `buttons` has the right one before the middle one, `button` the other way round.
  const BITS = [1, 4, 2, 8, 16], still = (e) => BITS.forEach((bit, n) => { if (!(e.buttons & bit)) up(`Mouse${n}`); });
  // A phone sends a mouse's events after a tap, too, and after a long one only when the finger goes up: so what lies on the glass is counted,
  // and for a while after it no mouse goes down. What a mouse holds it can always let go.
  let touched = -1e9;      // a first finger that comes down says that no other lies there, also when nobody told that one went up
  const pens = new Set(), pressed = new Set(), glass = (on) => (e) => { if (!mice(e)) { touched = performance.now(); if (on) { if (e.isPrimary) pens.clear(); pens.add(e.pointerId); } else pens.delete(e.pointerId); } };
  addEventListener('pointerdown', glass(true), { capture: true });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, glass(false), { capture: true });
  addEventListener('blur', () => { pens.clear(); pressed.clear(); });
  const real = () => !finger && !pens.size && performance.now() - touched > 800;
  addEventListener('mouseup', (e) => { if (pressed.delete(e.button)) up(`Mouse${e.button}`); if (real()) still(e); });
  addEventListener('pointerup', (e) => { if (mice(e) || another(e)) return; finger = null; up(`Mouse${e.button}`); });
  if (touch) {
    addEventListener('pointermove', (e) => { if (!another(e)) aim(e); });
    // The system took the finger away, for a call or a gesture of its own: then it was no tap either.
    addEventListener('pointercancel', (e) => { if (another(e)) return; finger = null; up('Mouse0'); taps.delete('Mouse0'); });
    addEventListener('blur', () => { finger = null; });
    // A finger that stays on the picture selects nothing and opens no menu.
    Object.assign(document.documentElement.style, { userSelect: 'none', webkitUserSelect: 'none', webkitTouchCallout: 'none' });
  }
  // Inside somebody else's page the mouse often can't be taken. Then moving it over the picture turns the view, as far as the
  // picture goes. A page that had the mouse once is only left by Escape, and waits for the next click.
  let had = false, loose = false, near = false;
  const refused = () => { loose = !had; };
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === canvas) { had = true; loose = false; } else for (let n = 0; n < 5; n++) up(`Mouse${n}`); });
  document.addEventListener('pointerlockerror', refused);
  document.documentElement.addEventListener('mouseleave', () => { near = false; });      // the way outside is no turn
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (mice(e)) return;
    if (e.isPrimary && e.pointerType === finger?.pointerType) finger = null;      // nobody told that the one before went up
    if (another(e)) return;
    if (touch) { finger = e; aim(e); }      // a finger has no way to where it comes down, so nothing told of the place before
    press(e);
  });
  // The first click only takes the mouse.
  const press = (e) => {
    if (mouse === 'look' && document.pointerLockElement !== canvas) { (async () => canvas.requestPointerLock())().catch(refused); if (!loose) return; }
    down(`Mouse${e.button}`);
  };
  canvas.addEventListener('mousedown', (e) => { if (!real()) return; aim(e); still(e); pressed.add(e.button); press(e); });
  addEventListener('mousemove', (e) => {
    if (real()) still(e);      // one that went up outside the window
    if (document.pointerLockElement === canvas || (loose && near)) { look[0] += e.movementX * 0.0022; look[1] -= e.movementY * 0.0022; }
    near = true;
    if (!touch) aim(e);      // after a tap a phone sends this late, maybe when the next finger is down already
  });
  addEventListener('wheel', (e) => { wheel -= Math.max(-1, Math.min(1, e.deltaY / [100, 3, 1][e.deltaMode])); }, { passive: true });

  sound = sounds({ game, module });
  const wrong = (e) => { console.error(e); note({ kind: 'game', text: e.message }); stop('The game stopped', `${e.message} Reload the page to start again.`); };
  if (game.i.has('orc_job')) workers = Array.from({ length: Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) }, () => {
    const w = worker('worker');
    w.postMessage({ module });
    w.busy = 0;
    w.onmessage = ({ data }) => { w.busy -= 1; coming.news = performance.now(); if (data.error) wrong(Error(data.error)); else if (running) game.jobDone(data.result); };
    w.onerror = (e) => wrong(Error(e.message || 'a background worker failed'));
    return w;
  });
  let asked = 0, answered = 0;
  coming.wanted = [];
  // Letters are waited for like the other files, or the first words would be set in ours.
  if (game.about.font) { asked += 1; coming.wanted.push(`assets/${game.about.font}`); letters.then(() => { answered += 1; }); }
  /** Sees to files and jobs. True when there was something new. */
  const background = () => {
    const before = asked;
    let jobs = 0;
    // One that doesn't come is an answer, too.
    for (const { i, path } of game.wants()) { asked += 1; coming.wanted.push(`assets/${path}`); file(path).then((b) => { if (running) game.give(i, b); }).catch(wrong).then(() => { answered += 1; }); }
    for (;;) {
      const free = workers.filter((w) => w.busy < 2).sort((a, b) => a.busy - b.busy)[0], job = free && game.job();
      if (!job) return jobs > 0 || asked > before;
      jobs += 1;
      free.busy += 1;
      free.postMessage({ job }, [job.buffer]);
    }
  };
  let last = null, owed = 0, lacking = null;
  // Whoever names a level gets that one, fixed. Else the game may choose by how long its pictures really take.
  const tells = game.i.has('orc_took') && !Object.hasOwn(LEVELS, params.get('level') ?? '');
  let work = 0, waiting = false, paused = false, pauses = 0;
  document.addEventListener('visibilitychange', () => { paused = true; pauses += 1; work = 0; if (document.hidden) persist(performance.now(), true); });
  const measure = (between) => {
    // A pause says nothing about this computer: a hidden page, or one that stood still because the computer slept or the
    // window was dragged.
    if (between >= PAUSE) { pauses += 1; work = 0; }
    if (!waiting) {
      const from = performance.now(), before = pauses, done = () => { waiting = false; };
      waiting = true;
      host.device.queue.onSubmittedWorkDone().then(() => { if (before === pauses) work = performance.now() - from; }, () => {}).then(done);
    }
    if (between > 0 && between < PAUSE && !paused && !document.hidden) { window.orcTook = { between, work }; if (tells) game.took(between, work); }
    if (!document.hidden) paused = false;
  };
  const fit = () => {
    const scale = Math.min(devicePixelRatio || 1, 2), width = Math.max(1, Math.round(innerWidth * scale)), height = Math.max(1, Math.round(innerHeight * scale));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    return [width, height];
  };
  const paint = (between) => { host.run(game.draw(...fit(), between)); words.show(game.words(), innerWidth, innerHeight); };
  const frame = (now) => {
    if (!running) return;
    try {
      // After a pause the game goes on where it was, it doesn't run after the clock.
      owed = Math.min(owed + (last === null ? 0 : (now - last) / 1000 * STEPS), 6);
      // What the last picture lacked is on its way, before all else. Until it is there the game stands still: nobody walks into a hole.
      if (game.waits()) { owed = 0; lacking ??= now; taps.clear(); wheel = 0; } else lacking = null;
      coming.sign(lacking !== null && now - lacking > 400);
      if (lacking !== null && performance.now() - Math.max(lacking, coming.news) > PATIENCE) throw Error('A file that is needed here doesn’t come. Look at your connection and load the page again.');
      const between = last === null ? 0 : now - last;
      last = now;
      while (owed >= 1) {
        let held = 0;
        actions.forEach((a, k) => { if (a.keys.some((c) => keys.has(c) || taps.has(c))) held |= 1 << k; });
        const bound = mouse === 'look' ? { look: [...look], point: [0, 0] } : { look: [0, 0], point: mouse === 'point' ? [...point] : [0, 0] };
        game.step({ held, ...bound, wheel });
        sound?.hear(game.heard, game.steps, () => game.camera());
        taps.clear();
        look.fill(0);
        wheel = 0;
        owed -= 1;
      }
      background();
      const why = game.problem();
      if (why) throw Error(why);
      paint(owed);
      sound?.look(() => game.camera());
      measure(between);
      persist(now);
    } catch (e) { return wrong(e); }
    requestAnimationFrame(frame);
  };

  // Nothing is stepped or drawn before the files are there that the game wants at once, and what is made of them.
  // Otherwise the scene comes piece by piece, and somebody walks before there is a floor. What it wants later holds
  // nothing up. No picture is asked for here, so it goes on in a hidden page as well.
  /** Waits for all that is on its way. False when it gave up on something that doesn't come. */
  const settled = async () => {
    // Somebody on a slow line waits as long as something comes.
    for (coming.news = performance.now(); running && performance.now() - coming.news < PATIENCE; await new Promise((done) => { setTimeout(done, 30); })) {
      background();
      const why = game.problem();
      if (why) throw Error(why);
      if (answered === asked && workers.every((w) => !w.busy)) return true;
    }
    return false;
  };
  (async () => {
    let all = await settled();
    // The first picture takes long, because all shaders are made for it. It is made behind the curtain, and neither the
    // game's clock nor orc_took hears of it. It may be the first to want a file, and then it is made again with that.
    // Whoever has waited in vain once doesn't wait a second time.
    for (let i = 0; running && i < 8; i++) {
      paint(0);
      await host.device.queue.onSubmittedWorkDone().catch(() => {});
      if (!running) return;
      const more = background(), why = game.problem();
      if (why) throw Error(why);
      if (!all || !more) break;
      all = await settled();
    }
    if (!running) return;
    cover.end();
    sound?.fetch();
    // What was pressed meanwhile was meant for a game that wasn't there yet.
    none();
    look.fill(0);
    wheel = 0;
    requestAnimationFrame(frame);
  })().catch(wrong);
}

/** For the tools: everything happens when it is asked for, and nothing by the clock. */
function driven({ game, host, words, module, letters }) {
  const settle = async () => { await letters; return game.settle(file); };
  return {
    about: game.about,
    problems,
    /** Plays on for `n` steps at most: { gone, over, judged }. */
    start(play) { this.player = new Player(game, play); },
    /** The same from the beginning, in a new game. */
    again(play) { game.free(); game = new Game(module, play); this.player = new Player(game, play); },
    look(...a) { game.look(...a); },
    async go(n) {
      let gone = 0, over = false;
      for (await settle(); gone < n; gone++, await settle()) if (!this.player?.next()) { if (this.player) { over = true; break; } game.step(); }
      return { gone, over, judged: this.player?.judged ?? [] };
    },
    async draw() {
      const width = canvas.width = innerWidth, height = canvas.height = innerHeight;
      // The picture itself may be the first to want a file. Then the same moment is drawn again, as it is with that file.
      let drawn = host.run(game.draw(width, height, 1));
      for (let i = 0; i < 8 && await settle(); i++) drawn = host.run(game.draw(width, height, 1));
      words.show(game.words(), width, height);
      await document.fonts.ready;      // a font comes only once a word uses it
      await words.ready();
      await host.done();
      return { step: game.steps, camera: game.camera(), drawn: { ...drawn, words: words.place.childElementCount, width, height }, numbers: game.numbers(), problem: game.problem() };
    },
  };
}

const plain = (e) => ({ kind: e.kind ?? (e.name === 'StreamError' ? 'stream' : 'game'), text: e.message, fix: e.fix, line: e.line });
if (tool) {
  // Errors leave here as plain objects: a thrown one would lose what to do about it.
  const safe = (work) => async (...a) => { try { return { ok: await work(...a) }; } catch (e) { return { wrong: plain(e) }; } };
  window.orc = open().then(driven).then((o) => ({ ok: true, about: o.about, problems, start: safe(async (p) => o.start({ ...p, seed: BigInt(p.seed) })), go: safe((n) => o.go(n)), draw: safe(() => o.draw()), look: safe(async (...a) => o.look(...a)), again: safe(async (p) => o.again({ ...p, seed: BigInt(p.seed) })) }), (e) => ({ ok: false, wrong: plain(e), problems }));
} else {
  // The name stands in the page's title before the game itself is there.
  const cover = curtain(coming.sizes ? document.title : ''), moves = setInterval(() => { if (running) cover.show(coming.part()); else clearInterval(moves); }, 50);
  open().then(async (o) => { cover.name(o.game.about.name); await keyboard(o.game.about); if (running) live(o, cover); }).catch((e) => { note(plain(e)); stop('This game can’t start here', e.message); });
  const done = cover.end;
  cover.end = () => { clearInterval(moves); done(); };
}
