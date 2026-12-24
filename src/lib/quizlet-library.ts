import type { AppData, StudySet } from '../model';
import {
  BASIL_MARKDOWN,
  OWNER_BASIL_CS_STATS_ID,
  OWNER_BASIL_CS_STATS_TITLE,
  createOwnerBasilCsStatsSet,
  isOwnerSetId,
} from './owner-set';
import { EXAM_DECKS, isExamSetId } from './course-decks';
import { hasExamImportMarker, isPaperSetId } from './library-rules';
import { DECK_PREFIX, deleteSet, nextDataTimestamp, upsertSet } from './store';


/** The course decks that ship with the app, papers, the owner's private decks, and decks people make. */
export function isKeptQuizletSetId(setId: string): boolean {
  return isExamSetId(setId) || isPaperSetId(setId) || isOwnerSetId(setId) || setId.startsWith(DECK_PREFIX);
}

export function clearSetTombstone(data: AppData, setId: string): AppData {
  if (data.tombstones[setId] === undefined) return data;
  const { [setId]: _removed, ...tombstones } = data.tombstones;
  return { ...data, tombstones };
}

/**
 * Fill a missing or empty Basil set with the bundled cards.
 * A deleted set stays deleted. A set that already has cards is left alone.
 */
function ensureBasilDeck(data: AppData, now: number): AppData {
  const existing = data.sets.find((set) => set.id === OWNER_BASIL_CS_STATS_ID);
  if (!existing) {
    if (data.tombstones[OWNER_BASIL_CS_STATS_ID]) return data;
    const stamp = nextDataTimestamp(data, now);
    return clearSetTombstone(upsertSet(data, createOwnerBasilCsStatsSet(stamp)), OWNER_BASIL_CS_STATS_ID);
  }
  if (existing.markdown.trim()) return data;
  return upsertSet(data, {
    ...existing,
    title: existing.title.trim() || OWNER_BASIL_CS_STATS_TITLE,
    markdown: BASIL_MARKDOWN,
    updatedAt: nextDataTimestamp(data, now),
  });
}

/**
 * The owner's signed-in library: the course decks and Basil CS/stats are filled in, papers,
 * private decks and decks made in the app are left alone, and decks from the old version are
 * removed everywhere. A course deck that was edited keeps the edits.
 */
export function ensureQuizletLibrary(data: AppData, now = Date.now()): AppData {
  let next = data;

  for (const set of data.sets) {
    if (isKeptQuizletSetId(set.id)) continue;
    next = deleteSet(next, set.id, nextDataTimestamp(next, now));
  }

  for (const set of next.sets) {
    if (isOwnerSetId(set.id)) next = clearSetTombstone(next, set.id);
  }

  for (const deck of EXAM_DECKS) {
    const existing = next.sets.find((set) => set.id === deck.id);
    if (!existing) {
      const stamp = nextDataTimestamp(next, now);
      const created: StudySet = { ...deck, createdAt: stamp, updatedAt: stamp };
      next = clearSetTombstone(upsertSet(next, created), deck.id);
    } else {
      if (!hasExamImportMarker(existing.markdown)
        && (existing.markdown !== deck.markdown || existing.title !== deck.title)) {
        next = upsertSet(next, {
          ...existing,
          title: deck.title,
          markdown: deck.markdown,
          updatedAt: nextDataTimestamp(next, now),
        });
      }
      next = clearSetTombstone(next, deck.id);
    }
  }

  return ensureBasilDeck(next, now);
}
