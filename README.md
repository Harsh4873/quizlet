# Quizlet

Quizlet is the owner's exam flashcard app, published at `https://harsh.bet/quizlet/` from `Harsh4873/quizlet`. It is the flashcard half split out of Research (Recall). Paper reading stays in `Harsh4873/research`.

## What it does

- Cards show up only after Sync on the owner vault. A signed-out visit and any Google account outside that vault see an empty library.
- The vault has two folders: **CSCE 627** (Exam 1, Exam 2, Exam 3, and Final exam) and **Research** (Basil CS/stats).
- Study modes: **Notes**, **Flashcards**, **Quiz**, **Blanks**, and **Match**.
- Exam 1 is cumulative. Exam 2 covers computability proofs, and Exam 3 covers complexity problems. Final exam is sheet questions 1-22, one card per lettered part. Cards still sit under `## Terms`, `## Rules`, `## Theorems`, and `## Examples`, and each card is labeled.
- Flashcards study the whole deck, or only **Gym** (Terms, Rules, Theorems) or **Examples** (desk work with paper), taken from the deck's `##` headings.
- Upload or drop `.pptx`, markdown, or a set export (`.json`) in Library. PPTX conversion runs in the browser and makes topic-grouped cards from split concepts, speaker notes, table rows, and captioned figures. Clear glossary definitions also make reverse and fill-in practice. Imports replace the selected exam deck on this device and in the synced owner vault, or upsert the private Basil set when owner-vault Sync is active.
- Optional Sync uses the shared private owner vault (`recall_users/{vaultId}/sets`). On sync it restores the bundled exam decks and preserves explicit imports, leaves `paper-*` and `owner-*` sets alone, and tombstones other stray flashcard decks. Unapproved Google accounts cannot sync.

## Privacy boundary

By default generation and storage run in the browser. Turning on **Sync** signs in with a verified, provisioned Google account and resolves it to the shared owner vault. There are no analytics.

PPTX images are embedded in the imported markdown so cards and notes work offline. Large or unsupported images keep their captions and are counted in the import notice. A presentation can be up to 40 MB; the importer reads up to 400 slides. Check the generated cards after import because question wording is generated from slide text with local rules.

## Local development

```bash
npm install
npm test
npm run typecheck
npm run test:rules   # Firestore rules against the emulator (needs Java + firebase-tools)
npm run build
npm run dev
```

## Deployment

1. Push to `main`; GitHub Actions tests, builds, and publishes `/quizlet/` to GitHub Pages. There is no app backend to deploy.
2. When `firestore.rules` changes, deploy it once to the shared Firebase project from an app that owns the shared ruleset. Keep the file byte-identical across sibling private apps.
