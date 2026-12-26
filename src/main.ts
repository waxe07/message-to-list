/**
 * Telegram for iOS where a message with a list in it becomes a checklist. A small mark next to the time shows that there is one. Pull it down or tap it:
 * the words go to their own lines and get circles to tick.
 */
import { CHAT } from './chat';
import { H, W, type Feed } from './feed';
import { settled } from './glass';
import { ICONS } from './icons';
import { List } from './list';
import { Tracker } from './motion';
import { parse } from './parse';
import { backButton, chatScreen, el, title } from './screen';

if (/iPhone|iPad|Macintosh/.test(navigator.userAgent)) document.body.classList.add('apple');
const phone = document.getElementById('phone')!, bare = new URLSearchParams(location.search).has('bare');
let feed: Feed, lists: List[] = [];

async function start() {
  await document.fonts.ready;
  let field: HTMLElement;
  ({ feed, field } = chatScreen(phone)); void field;
  title(phone); backButton(phone);
  el('island', phone); el('clock', phone, '19:20'); el('system', phone, ICONS.system);
  find();
  listen(); fit(); wake();
  Object.assign(window, { __settled: settled, __parse: parse, __scene: { feed, again, get lists() { return lists; }, get list() { return lists[lists.length - 1]; }, get running() { return running; } }, __ready: true });
}
/** Lists in the messages that are not looked through yet. */
function find() {
  for (const it of feed.items) {
    if (!List.fits(it) || lists.some((l) => l.item === it)) continue;
    const p = parse(it.m.text!);
    if (p) lists.push(new List(feed, it, p));
  }
}
/** For the loop of the video: the same conversation once more, further down. */
function again() {
  const from = feed.scroll.value;
  feed.veil = { from: feed.items.length, at: from };
  for (const m of CHAT.messages) feed.append(m).born.set(1);
  feed.lift.set(0); feed.scroll.place(from);
  find();
  wake();
}
function frame(dt: number) {
  feed.step(dt);
  for (const l of lists) l.step(dt);
  for (const l of lists) if (!l.resting) l.layout();
  feed.draw();
  for (const l of lists) l.draw();
}

// ---------- touch ----------
type Grab = { kind: 'handle' | 'pull' | 'row' | 'sweep' | 'tap' | 'scroll'; list?: List; row: number; on: boolean; x: number; y: number; last: number; track: Tracker };
let grab: Grab | undefined;
const local = (e: PointerEvent): [number, number] => { const b = phone.getBoundingClientRect(), k = b.width / W; return [(e.clientX - b.left) / k, (e.clientY - b.top) / k]; };

function listen() {
  phone.addEventListener('pointerdown', (e) => {
    if (grab) return;
    const [x, y] = local(e), list = lists.find((l) => l.onHandle(x, y) || l.rowAt(x, y) >= 0);
    phone.setPointerCapture(e.pointerId);
    grab = { kind: 'tap', list, row: list?.rowAt(x, y) ?? -1, on: false, x, y, last: y, track: new Tracker() };
    grab.track.reset(y, performance.now());
    feed.scroll.grab();
    if (list?.onHandle(x, y)) { grab.kind = 'handle'; list.grab(y); navigator.vibrate?.(6); } else if (list) { grab.kind = 'row'; grab.on = !list.rows[grab.row].done; list.press(grab.row, true); }
    wake();
  });
  phone.addEventListener('pointermove', (e) => {
    const g = grab;
    if (!g) return;
    const [x, y] = local(e);
    g.track.push(y, performance.now());
    if ((g.kind === 'handle' || g.kind === 'tap' || g.kind === 'row') && Math.hypot(x - g.x, y - g.y) > (g.kind === 'handle' ? 4 : 8)) {
      if (g.kind === 'handle') g.kind = 'pull';
      else if (g.kind === 'row' && g.list!.onCircle(g.x)) { g.kind = 'sweep'; g.list!.press(g.row, false); g.list!.tick(g.row, g.on); navigator.vibrate?.(5); }
      else { if (g.kind === 'row') g.list!.press(g.row, false); g.kind = 'scroll'; }
    }
    if (g.kind === 'pull') g.list!.drag(y - g.y);
    // Down along the circles: ticks one line after another.
    if (g.kind === 'sweep') { const i = g.list!.rowAt(g.x, y); if (i >= 0 && g.list!.rows[i].done !== g.on) { g.list!.tick(i, g.on); navigator.vibrate?.(5); } }
    if (g.kind === 'scroll') feed.scroll.drag(g.last - y);
    g.last = y;
    wake();
  });
  const finish = (e: PointerEvent) => {
    const g = grab;
    if (!g) return;
    grab = undefined;
    const v = g.track.velocity(performance.now()), l = g.list;
    if (g.kind !== 'pull' && g.kind !== 'handle') feed.scroll.release(g.kind === 'scroll' ? -v : 0); else feed.scroll.place(feed.scroll.value);
    if (e.type === 'pointercancel') { if (g.kind === 'pull' || g.kind === 'handle') l!.release(0); if (g.kind === 'row') l!.press(g.row, false); }
    else if (g.kind === 'pull') { l!.release(v); if (l!.open.target) navigator.vibrate?.(12); } else if (g.kind === 'handle') l!.toggleOpen();
    else if (g.kind === 'row') { l!.press(g.row, false); l!.tick(g.row); navigator.vibrate?.(8); }
    wake();
  };
  phone.addEventListener('pointerup', finish);
  phone.addEventListener('pointercancel', finish);
}

// ---------- the loop runs only while something moves ----------
let running = false, last = 0;
function wake() {
  if (running || !feed) return;
  running = true; last = 0;
  requestAnimationFrame(loop);
}
function loop(now: number) {
  frame(last ? Math.min((now - last) / 1000, 1 / 24) : 1 / 60);
  last = now;
  if (grab || !feed.resting || lists.some((l) => !l.resting)) requestAnimationFrame(loop); else { frame(0); running = false; }
}

/** On a computer - a phone in a frame, on a phone - the whole screen. */
function fit() {
  const w = innerWidth, h = innerHeight, wide = !bare && w > 520, k = bare ? 1 : wide ? Math.min(1.15, (h - 60) / (H + 24)) : Math.min(w / W, h / H);
  document.body.classList.toggle('framed', wide);
  document.body.classList.toggle('film', bare);          // recording without a graphics card: the blur needs a page to the right of the screen
  phone.style.transform = k === 1 ? '' : `scale(${k})`;
  if (bare) phone.style.cssText = 'left:0;top:0;margin:0';
}
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', () => { fit(); wake(); });
start();
