import { describe, expect, it } from 'vitest';
import {
  createSet,
  defaultData,
  deleteSet,
  exportBackup,
  getProgress,
  hasAccountData,
  knownCount,
  lastStudied,
  learningIds,
  libraryUnreadable,
  loadAccountData,
  loadData,
  loadOrAdoptOwnerVaultData,
  memoryStorage,
  nextDataTimestamp,
  readActiveAccountId,
  readBackup,
  recordAnswer,
  saveAccountData,
  saveData,
  toggleStar,
  upsertSet,
  withProgress,
  writeActiveAccountId,
} from '../src/lib/store';

describe('persistence round-trip', () => {
  it('starts a fresh signed-out browser with an empty private workspace', () => {
    const storage = memoryStorage();
    expect(readActiveAccountId(storage)).toBeNull();
    expect(loadData(storage)).toEqual({
      version: 1,
      sets: [],
      progress: {},
      tombstones: {},
      theme: 'auto',
    });
  });

  it('saves and reloads sets and progress', () => {
    const storage = memoryStorage();
    let data = defaultData();
    const set = createSet('Bio', '# Bio\n- **ATP**: energy\n', 1000);
    data = upsertSet(data, set);
    data = withProgress(data, set.id, recordAnswer(getProgress(data, set.id), 'card1', true, 2000));
    saveData(data, storage);

    const loaded = loadData(storage);
    expect(loaded.sets).toHaveLength(1);
    expect(loaded.sets[0].title).toBe('Bio');
    expect(loaded.progress[set.id].cards.card1.box).toBe(2);
    expect(loaded.progress[set.id].cards.card1.seen).toBe(1);
  });

  it('leaves the papers Paper reader keeps on the same site alone, and borrows only its theme', () => {
    const storage = memoryStorage();
    const papers = JSON.stringify({ version: 1, sets: [{ id: 'paper-1', title: 'P', markdown: '# P' }], theme: 'dark' });
    storage.setItem('recall.data.v1', papers);
    const opened = loadData(storage);
    expect(opened.sets).toEqual([]);
    expect(opened.theme).toBe('dark');
    expect(saveData(upsertSet(opened, createSet('Mine', '# Mine', 5)), storage)).toBe(true);
    expect(storage.getItem('recall.data.v1')).toBe(papers);
    expect(loadData(storage).sets).toHaveLength(1);
  });

  it('says when the browser refuses to store a deck', () => {
    const storage = memoryStorage();
    storage.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
    expect(saveData(defaultData(), storage)).toBe(false);
  });

  it('survives corrupt storage payloads', () => {
    const storage = memoryStorage();
    storage.setItem('flashcards.data.v1', '{not json');
    expect(loadData(storage)).toEqual(defaultData());
    expect(libraryUnreadable(null, storage)).toBe(true);
    storage.setItem('flashcards.data.v1', JSON.stringify({ version: 9, sets: [{ bogus: true }], theme: 'neon' }));
    const loaded = loadData(storage);
    expect(loaded.sets).toEqual([]);
    expect(loaded.theme).toBe('auto');
  });

  it('keeps browser-local libraries isolated by account UID', () => {
    const storage = memoryStorage();
    const first = upsertSet(defaultData(), createSet('First', '# First', 1));
    const second = upsertSet(defaultData(), createSet('Second', '# Second', 2));

    saveAccountData('uid-one', first, storage);
    saveAccountData('uid-two', second, storage);
    writeActiveAccountId('uid-two', storage);

    expect(hasAccountData('uid-one', storage)).toBe(true);
    expect(hasAccountData('uid-two', storage)).toBe(true);
    expect(loadAccountData('uid-one', storage).sets[0].title).toBe('First');
    expect(loadAccountData('uid-two', storage).sets[0].title).toBe('Second');
    expect(readActiveAccountId(storage)).toBe('uid-two');
  });

  it('adopts the authenticated legacy account cache into the shared vault once', () => {
    const storage = memoryStorage();
    const legacy = upsertSet(defaultData(), createSet('Legacy reader', '# Kept', 10));
    saveAccountData('legacy-uid', legacy, storage);

    const adopted = loadOrAdoptOwnerVaultData(
      'shared-vault',
      'legacy-uid',
      'legacy-uid',
      legacy,
      storage,
    );
    expect(adopted.sets[0].title).toBe('Legacy reader');

    const laterLegacy = upsertSet(legacy, createSet('Do not replay', '# Old cache', 20));
    expect(loadOrAdoptOwnerVaultData(
      'shared-vault',
      'legacy-uid',
      'legacy-uid',
      laterLegacy,
      storage,
    ).sets).toHaveLength(1);
  });

  it('can recover the authenticated UID cache when another account was last active', () => {
    const storage = memoryStorage();
    const owner = upsertSet(defaultData(), createSet('Owner cache', '# Owner', 10));
    const unrelated = upsertSet(defaultData(), createSet('Other cache', '# Other', 11));
    saveAccountData('owner-uid', owner, storage);

    const adopted = loadOrAdoptOwnerVaultData(
      'shared-vault',
      'owner-uid',
      'other-uid',
      unrelated,
      storage,
    );
    expect(adopted.sets.map((set) => set.title)).toEqual(['Owner cache']);
  });

  it('does not import a local cache tied only to a different legacy account', () => {
    const storage = memoryStorage();
    const unrelated = upsertSet(defaultData(), createSet('Other cache', '# Other', 11));
    const adopted = loadOrAdoptOwnerVaultData(
      'shared-vault',
      'owner-uid',
      'other-uid',
      unrelated,
      storage,
    );
    expect(adopted).toEqual(defaultData());
  });
});

describe('logical mutation clock', () => {
  it('advances past a future set timestamp observed from another device', () => {
    const data = upsertSet(defaultData(), {
      ...createSet('Future', '# Future', 1),
      createdAt: 50_000,
      updatedAt: 80_000,
    });
    expect(nextDataTimestamp(data, 1_000)).toBe(80_001);
  });

  it('also remembers future deletions and progress while offline', () => {
    const data = defaultData();
    data.tombstones.deleted = 90_000;
    data.progress.study = {
      updatedAt: 110_000,
      cards: {
        card: { box: 1, seen: 1, correct: 0, wrong: 1, starred: false, last: 100_000 },
      },
    };
    expect(nextDataTimestamp(data, 1_000)).toBe(110_001);
  });
});

describe('mastery ladder', () => {
  it('climbs on correct answers and drops to learning on wrong ones', () => {
    let progress = getProgress(defaultData(), 'set');
    progress = recordAnswer(progress, 'c', true, 1); // unseen -> 2
    expect(progress.cards.c.box).toBe(2);
    progress = recordAnswer(progress, 'c', true, 2); // -> 3
    expect(progress.cards.c.box).toBe(3);
    progress = recordAnswer(progress, 'c', true, 3); // stays 3
    expect(progress.cards.c.box).toBe(3);
    progress = recordAnswer(progress, 'c', false, 4); // -> 1
    expect(progress.cards.c.box).toBe(1);
    expect(progress.cards.c.correct).toBe(3);
    expect(progress.cards.c.wrong).toBe(1);
  });

  it('counts a card as known when its last answer was right', () => {
    let progress = getProgress(defaultData(), 'set');
    progress = recordAnswer(progress, 'a', true, 1);
    progress = recordAnswer(progress, 'b', false, 3);
    expect(knownCount(progress, ['a', 'b', 'c'])).toBe(1);
    expect([...learningIds(progress, ['a', 'b', 'c'])]).toEqual(['b', 'c']);
    expect(knownCount(recordAnswer(progress, 'a', false, 4), ['a'])).toBe(0);
    expect(lastStudied(progress)).toBe(3);
    expect(lastStudied(undefined)).toBe(0);
  });

  it('toggles stars without touching answer stats, stamping last-touched', () => {
    let progress = getProgress(defaultData(), 'set');
    progress = toggleStar(progress, 'x', 7);
    expect(progress.cards.x.starred).toBe(true);
    expect(progress.cards.x.seen).toBe(0);
    expect(progress.cards.x.last).toBe(7);
    progress = toggleStar(progress, 'x', 8);
    expect(progress.cards.x.starred).toBe(false);
  });
});

describe('set management and export', () => {
  it('upserts, deletes, and brings decks back from a backup', () => {
    let data = defaultData();
    const set = createSet('Chem', '# Chem', 5);
    data = upsertSet(data, set);
    data = upsertSet(data, { ...set, title: 'Chemistry' });
    expect(data.sets).toHaveLength(1);
    expect(data.sets[0].title).toBe('Chemistry');

    data = withProgress(data, set.id, recordAnswer(getProgress(data, set.id), 'c', true, 6));
    const [restored] = readBackup(exportBackup(data, data.sets, 10));
    expect(restored).toMatchObject({ title: 'Chemistry', markdown: '# Chem' });
    expect(restored.progress.cards.c.box).toBe(2);

    data = deleteSet(data, set.id, 7);
    expect(data.sets).toHaveLength(0);
    expect(data.progress[set.id]).toBeUndefined();
    expect(data.tombstones[set.id]).toBe(7);
  });

  it('reads single decks saved by earlier versions and refuses other files', () => {
    expect(readBackup(JSON.stringify({ format: 'recall-set', title: 'Old', markdown: 'Q: One?\nA: Yes.' }))[0].title).toBe('Old');
    expect(() => readBackup('{"format":"other"}')).toThrow(/isn’t a backup/);
    expect(() => readBackup('nope')).toThrow(/isn’t a backup/);
  });

  it('generates distinct ids for different content and times', () => {
    const a = createSet('A', 'alpha', 1);
    const b = createSet('B', 'beta', 2);
    expect(a.id).not.toBe(b.id);
  });
});
