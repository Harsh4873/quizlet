# Flashcards

Make flashcards from a list, slides or notes, and study them with cards, a quiz, typing or matching.

https://harsh.bet/quizlet/

## What it does

- Reads pasted lists, spreadsheet cells, question and answer lines, and Markdown notes.
- Reads PowerPoint, Word, CSV and text files in the browser. Nothing is uploaded.
- Studies a deck as cards, a multiple-choice quiz, typed answers or a matching game, and offers only the ones that suit its cards.
- Keeps track of which cards you know, and can go over just the rest.
- Shares a whole deck inside a link, with no server involved.
- Keeps everything in the browser, with a backup file. Sync is only set up for the site owner.

## Run it

```sh
npm ci
npm run dev
```

Checks before publishing:

```sh
npm test
npm run test:rules   # needs the Firestore emulator
npm run typecheck
npm run build
```

## How it works

| Part | Where |
| --- | --- |
| Reading pasted text, and the saved form of a deck | `src/lib/deck-text.ts` |
| Reading files | `src/lib/import-file.ts`, `pptx-import.ts` |
| Quiz, typing and matching rules | `src/lib/questions.ts`, `answer.ts` |
| Links that hold a deck | `src/lib/share.ts` |
| Saved decks, progress and backups | `src/lib/store.ts` |
| The owner's synced library | `src/lib/quizlet-library.ts`, `cloud.ts` |

A deck is saved as a Markdown list. A card's id comes from its front, so fixing an answer keeps its progress.

Paper reader runs on the same site and keeps its papers under `recall.data.v1`. This app only reads the theme from there and saves its own decks under `flashcards.data.v1`.

`firestore.rules` is shared by several apps in the same Firebase project. Deploying it replaces the rules for all of them, so keep it identical across those repositories.

## Deploy

A push to `main` runs the checks and publishes to GitHub Pages. It does not deploy the Firestore rules.
