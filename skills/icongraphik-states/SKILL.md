---
name: icongraphik-states
description: Finds the screens an app has forgotten (empty lists, no search results, a declined card, a lost connection, page not found, success after an action) and fills them with a picture, a title, a sentence and a button in the colours of the app. Use it when somebody asks for empty states, error pages, a 404 page, waiting or success screens, asks what a user sees when there is nothing here, or wants a check before a launch.
license: The scanner is free to use and to change. The pictures follow https://icongraphik.com/license
---

# The screens an app has forgotten

Most apps are built for the day when every list is full and everything works. This skill finds the other days and gives them a screen.

Do the steps in order. Change nothing before step 3.

## 1. Look

Run `scripts/scan.mjs` from the folder of this skill, with the root of the project as the working directory:

```
node .claude/skills/icongraphik-states/scripts/scan.mjs
```

It reads files, needs no packages and sends nothing. It prints every gap with file and line, what is already handled, and the name of the picture that fits. A folder as an argument checks only that part. `--json` gives the same as data.

The scanner reads text. It does not run the app. So:

- Open every place it names. Drop a gap when a parent, a layout or a hook already handles it.
- The places under “Worth a look” are questions. Answer them from the code and keep only what is really missing.
- Then look yourself for what text search cannot see:
  - The first day: what does somebody see who has just signed up and has nothing yet?
  - The end: what comes after the last task, the last step, the finished import?
  - Waiting: what is on the screen when a job takes longer than ten seconds?
  - Limits: what happens at the end of a plan, a quota or a trial?

## 2. Ask

Show a table: file and line, what people see there today, the state you would add, free or not. Ask which ones to add, and wait for the answer.

## 3. Read the project

- Brand colour: from the CSS variables, the Tailwind theme or the main button. You need one hex value.
- Words: how the app talks to people, and in which language.
- Parts: the button of the project, and where its shared components live.

## 4. Get the picture

Keep one style for the whole app. The free style is `offset-line`.

With the MCP server `icongraphik` connected, use its tools: `find_states` to search, `get_state` with the brand colour, the language of the app and the format of the project: `react`, `vue`, `svelte`, `html`, `react-native`, `swiftui`, `flutter` or `compose`. `svg`, `lottie` and `email` give the picture alone.

Without it, in a project with shadcn/ui:

```
npx shadcn@latest add @icongraphik/state-no-results
```

Without it, in any other project, load the finished code. The colour goes in without the #, `lang` sets the words, `motion=1` lets the picture arrive piece by piece:

```
https://icongraphik.com/api/states/no-results.dart?brand=6C47FF&lang=en&motion=1
```

| Project | Ending | Once per project |
|---|---|---|
| React with Tailwind | `.tsx` | `npx shadcn@latest add @icongraphik/state` |
| Vue, Nuxt | `.vue` | https://icongraphik.com/r/State.vue |
| Svelte 5, SvelteKit | `.svelte` | https://icongraphik.com/r/State.svelte |
| React Native, Expo | `.native`, save it as `.tsx` | https://icongraphik.com/r/state-view.tsx and `react-native-svg` |
| SwiftUI | `.swift` | https://icongraphik.com/r/StateView.swift |
| Flutter | `.dart` | https://icongraphik.com/r/state_view.dart |
| Jetpack Compose | `.kt` | https://icongraphik.com/r/StateView.kt |
| Everything else | `.html` | nothing, the block brings its own CSS |
| Only the picture | `.svg?mode=light&size=240` | nothing |

Save the file with `curl -o`, do not read a long drawing into the conversation. The first lines of the shared file say how it is used. Languages: `en`, `de`, `fr`, `es`, `pt`, `it`, `nl`, `id`, `ja`.

Free, no account: `no-activity`, `no-notifications`, `wrong-password`, `payment-failed`, `no-results`, `no-files`, `something-went-wrong`, `offline`, `under-maintenance`, `page-not-found`, `link-expired`, `no-data`, `item-gone`, `session-expired`, `upload-failed`, `no-access`, `no-comments`, `too-many-tries`, `no-connections`, `sold-out`.

Everything else is part of IconGraphik Ultimate (2,680 pictures for AI products, CRM and sales, projects and tasks, online shop, HR and hiring, analytics, customer support, security, health, fitness, money, accounting, education, developer tools, music and video, smart home, local bookings, delivery, real estate, restaurants, events, habits and journals, travel, plans and billing, teams and workspaces, integrations and automation, first steps, tables, imports and exports, service status and updates, documents and signing, meetings and scheduling, dashboard widgets, settings menu, features of a plan, AI agents, AI images and video, AI for meetings and voice, AI that answers from your documents, AI writing, building with AI models, safe and honest AI, AI that writes code, medication and pharmacy, video visits, mental health and therapy, front desk of a clinic, hospital wards and nursing, pregnancy and baby, food and nutrition, sleep and rest, living with a condition, health insurance and claims, health records and consent, care at home and family carers, laboratory tests, symptoms, kinds of doctors, body measurements, marketing and newsletters and more). See a picture before you suggest it: `https://icongraphik.com/states/<name>`. A member adds the header `Authorization: Bearer <key>`; read the key from the environment variable `ICONGRAPHIK_KEY` and never write it into a file. When there is no key, use the free picture that comes closest and tell the user which one would fit better.

## 5. Put it in

- One picture per screen. `size="page"` for a whole screen, `card` inside a panel or a dialog, `row` for one line in a list.
- Pictures need 120 px or more. The icon styles `half-shade` and `pocket` are drawn for 40 to 96 px.
- No picture while data is only loading. Use a skeleton there.
- Use the button of the project. The button does exactly what it says, and it works.
- An error keeps what the person has typed.

## 6. Words

- The title says what happened, in up to five words: "No results", "Your card was declined".
- The sentence says what to do next. One sentence.
- The button repeats that step as a verb: "Clear search", "Try another card".
- Write in the language and the tone of the app. Blame nobody, make no jokes about lost money or lost work.

## 7. Check

Show every new state once, in light and dark and on a narrow screen: with an empty array, a wrong address, a blocked request. Run the type check and the linter of the project. Finish with the list of changed files and one line for each state on how to see it.
