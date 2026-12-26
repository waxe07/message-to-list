/**
 * Finds a list inside an ordinary message: "please bring the tripod, two batteries and tape". Everything is done on the phone with simple rules.
 * keep - words that stay, drop - words and signs that only tied the line together.
 */
export type Piece = { text: string; start: number; keep: boolean };
export type Parsed = { title: Piece[]; items: Piece[][] };

const LEAD = /(.*?(?::|\b(?:bring|buy|get|take|pack|need|needs|send|order|prepare|check|fix|add|include|have))(?=\s))\s+/i;
const words = (text: string, from: number): Piece[] => [...text.matchAll(/\S+/g)].map((m) => ({ text: m[0], start: from + m.index, keep: true }));

export function parse(text: string): Parsed | undefined {
  const lead = LEAD.exec(text), at = lead ? lead[0].length : 0, body = text.slice(at);
  const parts: { text: string; start: number }[] = [];
  let from = 0;
  for (const m of [...body.matchAll(/,\s*(?:and\s+)?|\s+and\s+|;\s*|$/g)]) { if (m.index > from) parts.push({ text: body.slice(from, m.index), start: at + from }); from = m.index + m[0].length; }
  // Three things or more, each of them short: otherwise it is just a sentence with commas.
  if (parts.length < 3 || parts.some((p) => p.text.split(/\s+/).length > 6)) return undefined;
  const items = parts.map((p) => words(p.text, p.start).map((w, i, all) => ({ ...w, keep: !(i === 0 && all.length > 1 && /^(the|a|an|some)$/i.test(w.text)) })));
  const last = items[items.length - 1], end = last[last.length - 1], tail = /[.?!]+$/.exec(end.text);
  if (tail) { last.pop(); last.push({ ...end, text: end.text.slice(0, -tail[0].length) }, { text: tail[0], start: end.start + end.text.length - tail[0].length, keep: false }); }
  // What is left between the parts: commas and "and".
  for (let i = 0; i < parts.length - 1; i++) { const a = parts[i].start + parts[i].text.length, gap = text.slice(a, parts[i + 1].start); for (const m of gap.matchAll(/\S+/g)) items[i].push({ text: m[0], start: a + m.index, keep: false }); }
  return { title: words(text.slice(0, at), 0), items };
}
