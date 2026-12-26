export type Person = { name: string; avatar: string; color: string };
export type Message = { who: string; mine: boolean; time: string; minute: number; day: string; text?: string; photo?: string; album?: string[] };
/** One line: who (w - waxe, other letters - people), time, then text. @name - photo, @a+b+c - album, the words after it are the caption. */
export const talk = (days: [string, string][]): Message[] => days.flatMap(([day, lines]) => lines.trim().split('\n').map((line) => message(day, line)));
export function message(day: string, line: string): Message {
  const [, who, time, rest] = /^(\S) (\d\d:\d\d) (.+)$/.exec(line.trim())!, [h, m] = time.split(':').map(Number);
  const base = { who, mine: who === 'w', time, minute: h * 60 + m, day }, media = /^@([\w+]+) ?(.*)$/.exec(rest);
  if (!media) return { ...base, text: rest };
  const ids = media[1].split('+');
  return { ...base, ...(ids.length > 1 ? { album: ids } : { photo: ids[0] }), text: media[2] || undefined };
}

export const CHAT: { name: string; avatar: string; status: string; people?: Record<string, Person>; messages: Message[] } = {
  name: 'Hannah Cole', avatar: 'hannah', status: 'last seen at 18:52', messages: talk([
    ['Today', `
      h 14:44 Hi! I'm on my way back from the studio
      w 14:50 Hi Hannah! How is it?
      h 15:02 @room This one is ours tomorrow, from 10 to 4
      w 15:10 Great light. What should I bring?
      h 15:14 Please bring the tripod, spare batteries, the grey backdrop, tape and the signed contract
      w 15:16 Ok, I'll pack in the evening
      h 15:17 Thank you, see you at 10`]]),
};
