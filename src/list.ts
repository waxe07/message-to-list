/**
 * A message with things listed in it turns into a checklist. The lower edge of the bubble follows the finger, and as soon as there is room for a line,
 * its words come down to it. Sizes of the checklist are those of Telegram iOS (ChatMessageTodoBubbleContentNode).
 */
import type { Feed, Item } from './feed';
import { FLOOR } from './feed';
import { clamp, lerp, part, smooth, Spring } from './motion';
import type { Parsed, Piece } from './parse';
import { el } from './screen';

const TOP = 47, ROW = 46, LEFT = 58, FOOT = 52, WIDE = 270;
type Moving = { node: HTMLElement; ax: number; ay: number; bx: number; by: number; row: number; keep: boolean; capital?: { low: HTMLElement; up: HTMLElement; rest: HTMLElement; a: number; b: number }; torn?: boolean; bold?: [HTMLElement, HTMLElement] };
type Row = { circle: HTMLElement; line: HTMLElement; strike: HTMLElement; words: Moving[]; done: boolean; tick: Spring; press: Spring; w: number };
const RING = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><circle class="r" cx="12" cy="12" r="10.500" stroke="#ffffff66"/><circle class="f" cx="12" cy="12" r="11" fill="#3e88f7"/><path class="c" d="M7 13.130L10.280 16.370L17 9" stroke="#fff" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 2"/></svg>';
const HANDLE = '<svg width="22" height="18" viewBox="0 0 22 18" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"><path class="p" d="M3 4.600l1.300 1.300 2.300-2.700"/><path class="q" d="M3 11.900l1.300 1.300 2.300-2.700"/><path class="l1" d="M10 4.700h8.500"/><path class="l2" d="M10 12h8.500"/></svg>';

export class List {
  /** 0 - a message, 1 - a list. */
  readonly open = new Spring(0, { stiffness: 210, damping: 27 });
  readonly rows: Row[] = [];
  private title: Moving[] = [];
  private layer: HTMLElement;
  private kind: HTMLElement;
  private foot: HTMLElement;
  private handle: HTMLElement;
  private small: HTMLElement;
  private h0: number; private h1: number; private from = 0;
  private hold = new Spring(0, { stiffness: 600, damping: 40 });
  private shown = -1;
  private bump = new Spring(1, { stiffness: 400, damping: 24 });
  dragging = false;

  constructor(private feed: Feed, readonly item: Item, parsed: Parsed) {
    const { node } = item, text = item.text!, span = text.firstElementChild!, raw = span.firstChild as Text, range = document.createRange(), t0 = text.offsetTop, l0 = text.offsetLeft;
    this.h0 = item.h; this.h1 = TOP + ROW * parsed.items.length + FOOT;
    this.layer = el('sheet', node);
    const k = node.getBoundingClientRect().width / item.w || 1, o = text.getBoundingClientRect(), make = (p: Piece, row: number, cls = ''): Moving => {
      range.setStart(raw, p.start); range.setEnd(raw, p.start + p.text.length);
      const b = range.getBoundingClientRect(), n = el(`word ${cls}`, this.layer);
      n.textContent = p.text;
      return { node: n, ax: l0 + (b.left - o.left) / k, ay: t0 + (b.top - o.top) / k - (22.4 - b.height / k) / 2, bx: 0, by: 0, row, keep: p.keep };
    };
    const space = 4.6, width = (s: string, cls = '') => { const n = el(`word ${cls}`, this.layer, ''); n.textContent = s; const w = n.getBoundingClientRect().width / k; n.remove(); return w; };
    // The heading keeps its place and becomes bold.
    let x = l0;
    for (const p of parsed.title) { const m = make(p, -1); m.node.textContent = ''; m.bold = [el('', m.node), el('b', m.node)]; for (const q of m.bold) q.textContent = p.text; m.bx = x; m.by = t0; x += width(p.text, 'b') + space; this.title.push(m); }
    this.kind = el('kind', this.layer, 'Checklist, only you see it');
    parsed.items.forEach((pieces, i) => {
      const y = TOP + ROW * i, row: Row = { circle: el('circle', this.layer, RING), line: el('line', this.layer), strike: el('strike', this.layer), words: [], done: false, tick: new Spring(0, { stiffness: 420, damping: 27 }), press: new Spring(0, { stiffness: 700, damping: 40 }), w: 0 };
      row.circle.style.transform = `translate(12px,${y + 11}px)`; row.line.style.cssText = `width:${item.w - LEFT}px;transform:translate(${LEFT}px,${y + ROW - 0.33}px)`;
      let at = LEFT, first = true;
      for (const p of pieces) {
        const m = make(p, i);
        if (p.keep) {
          const up = first ? p.text[0].toUpperCase() + p.text.slice(1) : p.text;
          if (up !== p.text) {
            m.node.textContent = '';
            const c = m.capital = { low: el('', m.node), up: el('', m.node), rest: el('', m.node), a: width(p.text) - width(p.text.slice(1)), b: width(up) - width(p.text.slice(1)) };
            c.low.textContent = p.text[0]; c.up.textContent = up[0]; c.rest.textContent = p.text.slice(1);
          }
          m.bx = at; m.by = y + 12.4; at += width(up) + space; first = false;
        } else { m.bx = m.ax; m.by = m.ay; }
        row.words.push(m);
      }
      const kept = row.words.filter((m) => m.keep);
      if (kept.some((m) => Math.abs(m.ay - kept[0].ay) > 2)) for (const m of kept) m.torn = true;      // the thing was torn between two lines of the text
      row.w = at - space - LEFT;
      this.rows.push(row);
    });
    this.foot = el('foot', this.layer); this.foot.style.top = `${this.h1 - FOOT + 12}px`;
    const stamp = node.querySelector<HTMLElement>('.stamp')!;
    this.handle = el('handle', stamp, HANDLE); this.small = el('small', stamp);
    stamp.prepend(this.handle, this.small);
    this.count(); this.draw();
  }
  static fits(item: Item) { return !item.m.mine && !!item.text && !item.media && item.w >= WIDE - 60; }
  get done() { return this.rows.filter((r) => r.done).length; }
  get resting() { return this.open.resting && this.hold.resting && this.bump.resting && !this.dragging && this.rows.every((r) => r.tick.resting && r.press.resting); }

  /** Point of the screen to the bubble. */
  private local(x: number, y: number): [number, number] { return [x - this.item.x, y - this.feed.screenY(this.item.y)]; }
  onHandle(x: number, y: number) { const [a, b] = this.local(x, y); return a > this.item.w - 92 && a < this.item.w + 12 && b > this.item.h - 34 && b < this.item.h + 14; }
  rowAt(x: number, y: number) { const [a, b] = this.local(x, y), i = Math.floor((b - TOP) / ROW); return this.open.target === 1 && this.open.value > 0.9 && a > 0 && a < this.item.w && b > TOP && i >= 0 && i < this.rows.length ? i : -1; }
  onCircle(x: number) { return x - this.item.x < LEFT; }

  /** How far the finger has to go: as much as the bubble grows, or less if the screen ends earlier. */
  private reach = 1;
  grab(y: number) { this.reach = this.open.target ? this.h1 - this.h0 : Math.min(this.h1 - this.h0, Math.max(120, 846 - y)); this.start = this.open.value; this.dragging = true; this.hold.to(1); if (!this.open.target && this.open.value < 0.01) this.from = this.feed.scroll.value; }
  private start = 0;
  drag(dy: number) { const v = this.start + dy / this.reach; this.open.set(v > 1 ? 1 + (v - 1) * 0.16 : v < 0 ? v * 0.1 : v); }
  release(velocity: number) {
    const v = velocity / this.reach, to = Math.abs(v) > 0.7 ? (v > 0 ? 1 : 0) : this.open.value > (this.start > 0.5 ? 0.72 : 0.3) ? 1 : 0;
    this.dragging = false; this.hold.to(0); this.open.velocity = clamp(v, -8, 8); this.open.target = to;
  }
  toggleOpen() { this.dragging = false; this.hold.to(0); if (!this.open.target) this.from = this.feed.scroll.value; this.open.to(this.open.target ? 0 : 1); }
  press(i: number, on: boolean) { this.rows[i]?.press.to(on ? 1 : 0); }
  tick(i: number, on = !this.rows[i].done) { const r = this.rows[i]; if (r.done === on) return; r.done = on; r.tick.to(on ? 1 : 0); this.bump.set(0.6); this.bump.to(1); this.count(); }
  private count() { if (this.shown === this.done) return; this.shown = this.done; this.foot.textContent = `${this.done} of ${this.rows.length} completed`; this.small.textContent = this.done ? `${this.done}/${this.rows.length}` : ''; }

  step(dt: number) { if (!this.dragging) this.open.step(dt); this.hold.step(dt); this.bump.step(dt); for (const r of this.rows) { r.tick.step(dt); r.press.step(dt); } }
  /** The bubble grows, everything below moves down; what does not fit above the input field moves the history up. */
  layout() {
    const p = Math.max(0, this.open.value), moving = !this.open.resting || this.dragging;
    this.feed.resize(this.item, lerp(this.h0, this.h1, p));
    if (moving) { const s = this.feed.scroll; if (this.open.target || this.dragging) { const over = this.feed.screenY(this.item.y) + (s.value - this.from) + this.item.h + 8 - FLOOR; s.place(Math.min(this.from + Math.max(0, over), Math.max(s.max, this.from))); } else s.place(Math.min(s.value, s.max)); }
  }
  draw() {
    const v = this.open.value, p = clamp(v), on = p > 0.0005 || this.dragging;
    this.item.text!.style.visibility = on ? 'hidden' : ''; this.layer.style.visibility = on ? '' : 'hidden';
    const head = smooth(part(p, 0.05, 0.5)), bold = part(p, 0.3, 0.42);
    for (const m of this.title) { m.node.style.transform = `translate(${lerp(m.ax, m.bx, head).toFixed(2)}px,${lerp(m.ay, m.by, head).toFixed(2)}px)`; m.bold![0].style.opacity = String(1 - smooth(part(bold, 0.3, 1))); m.bold![1].style.opacity = String(smooth(part(bold, 0, 0.7))); }
    this.kind.style.opacity = String(smooth(part(p, 0.55, 0.9)));
    this.rows.forEach((r, i) => {
      const show = smooth(part(p, 0.62 + 0.05 * i, 0.82 + 0.04 * i)), d = Math.max(0, r.tick.value);
      for (const m of r.words) {
        // The lines spread together with the bubble, and once there is a line between them, the words go to the left. So they never run through each other.
        const x = lerp(m.ax, m.bx, smooth(part(p, 0.36 + 0.03 * i, 0.86 + 0.03 * i))), y = lerp(m.ay, m.by, m.keep ? p : 0);
        m.node.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)`;
        m.node.style.opacity = m.keep ? String((1 - 0.55 * clamp(d)) * (m.torn ? 1 - 0.85 * Math.sin(Math.PI * part(p, 0.34, 0.86 + 0.03 * i)) : 1)) : String(1 - smooth(part(p, 0, 0.16)));
        const c = m.capital, u = smooth(part(p, 0.5, 0.75));
        if (c) { c.low.style.opacity = String(1 - u); c.up.style.opacity = String(u); c.rest.style.transform = `translateX(${lerp(c.a, c.b, u).toFixed(2)}px)`; }
      }
      r.circle.style.opacity = String(show); r.circle.firstElementChild!.setAttribute('style', `transform:scale(${((0.6 + 0.4 * show) * (1 - 0.1 * r.press.value)).toFixed(4)})`);
      const [, fill, check] = [...r.circle.firstElementChild!.children] as SVGElement[];
      fill.style.transform = `scale(${d.toFixed(4)})`; check.style.strokeDashoffset = String(1 - smooth(part(d, 0.25, 0.95))); check.style.opacity = d < 0.05 ? '0' : '1';
      r.line.style.opacity = i === this.rows.length - 1 ? '0' : String(show);
      r.strike.style.width = `${r.w + 2}px`; r.strike.style.transform = `translate(${LEFT - 1}px,${TOP + ROW * i + 24}px) scaleX(${smooth(part(d, 0.1, 1)).toFixed(4)})`; r.strike.style.opacity = String(show * 0.6);
    });
    this.foot.style.opacity = String(smooth(part(p, 0.8, 1)));
    this.foot.style.transform = `scale(${(0.94 + 0.06 * this.bump.value).toFixed(4)})`;
    this.small.style.opacity = String(1 - smooth(part(p, 0, 0.2)));
    // The two ticks of the handle turn into one arrow that folds the list back.
    const a = smooth(part(p, 0.55, 1)), h = this.hold.value, [k1, k2, l1, l2] = [...this.handle.firstElementChild!.children] as SVGElement[];
    k1.style.opacity = k2.style.opacity = String(1 - smooth(part(a, 0, 0.5)));
    l1.setAttribute('d', `M${lerp(10, 6.500, a).toFixed(2)} ${lerp(4.700, 11, a).toFixed(2)}L${lerp(18.500, 11, a).toFixed(2)} ${lerp(4.700, 6.500, a).toFixed(2)}`);
    l2.setAttribute('d', `M${lerp(10, 11, a).toFixed(2)} ${lerp(12, 6.500, a).toFixed(2)}L${lerp(18.500, 15.500, a).toFixed(2)} ${lerp(12, 11, a).toFixed(2)}`);
    this.handle.style.transform = `scale(${(1 + 0.22 * h).toFixed(3)})`;
  }
}
