# Message to list: pull a message down, and it is a checklist

"Please bring the tripod, spare batteries, the grey backdrop, tape and the signed contract."
Pull the message down, and every thing goes to its own line with a circle to tick.

[![A message with things listed in it opens into a checklist](Media/preview.jpg)](Media/demo.mp4)

* [Media/demo.mp4](Media/demo.mp4): the concept (1080×1080, 60 fps, loops)
* [Media/calm.mp4](Media/calm.mp4): the same story with an almost still camera
* [Media/interface.mp4](Media/interface.mp4): a plain screen recording, without the 3D phone

## Why

What to buy, what to bring, what to check: such lists come as one sentence, and then you read it again and again so as not to forget anything.
Telegram has checklists, but somebody has to make one by hand.

* **A small mark next to the time** shows that there is a list in the message.
* **Pull it down** or tap it. The lower edge follows the finger, and the words go to their lines.
* **Tick** what is done. Slide down along the circles to tick several at once.
* **Pull it back up**, and it is a message again, with "3/5" next to the time.

The message of the other person is not changed. The list is only for you.

## Try it

Download [prototype.html](prototype.html) and open it in a browser, on a computer or on a phone. One file, works offline.

Build it yourself (Node 18+):

```sh
npm install
node build.mjs      # dist/message-to-list.html
```

## Status

This is a **working standalone prototype** in TypeScript: every gesture and animation in the videos runs from this code.
It is not wired into a Telegram client yet, that would be the next step.

The search for the list, the gesture and the ticks are live. The rules are in `src/parse.ts` and work without a network.

## How it could plug into Telegram iOS

The prototype follows the metrics and behaviour of the official sources (`4334a025cfdf`, 30 Nov 2026).

| Step | What is already there |
|---|---|
| The look | The checklist of Telegram (`ChatMessageTodoBubbleContentNode`): the same rows, circles and the line "3 of 5 completed" |
| Finding the list | Three or more short things between commas, semicolons and "and". Everything on the phone |
| The ticks | Kept on the phone next to the message, or in the cloud to have them on all devices |

**What is open.** Other languages need their own words for "and" and "bring". Lists written line by line are even easier to find, the prototype does not do it yet.
A button to share the list with the other person as an ordinary checklist.

## Repository

| Path | What |
|---|---|
| `src/parse.ts` | Finds a list in a sentence |
| `src/list.ts` | The message opens into a checklist and back |
| `src/main.ts` | Gestures |
| `src/feed.ts`, `src/screen.ts` | Chat history, title bar, input field |
| `src/motion.ts` | Exact springs, finger velocity, scrolling with inertia |
| `src/glass.ts`, `src/liquid.ts` | The glass of the buttons |
| `src/chat.ts` | The conversation in the prototype |

## Good to know

* No libraries. The render loop sleeps when nothing moves.
* The conversation and the people are made up. The authors of the photos are in [PHOTOS.md](PHOTOS.md).
* The bubble shape is ported from Telegram iOS, the icons and the chat pattern come from its resources, so the code is under
  [GPL-2.0](LICENSE).

Concept and design: [@waxe07](https://t.me/waxe07)
