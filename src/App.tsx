import { useEffect, useMemo, useRef, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import type { AppData, Mode, StudySet, SyncStatus, TermCard, Theme } from './model';
import { MODES } from './model';
import type { CloudEngine } from './lib/cloud';
import { copyText } from './lib/clipboard';
import { isExamSetId } from './lib/course-ids';
import { deckCsv, deckMarkdown, isCardDeck, type DeckCard } from './lib/deck-text';
import { extractStudyMaterial } from './lib/extract';
import { isPaperSetId, markExamImport, offlineLibraryWrite } from './lib/library-rules';
import { MAX_LINK, packDeck } from './lib/share';
import {
  createSet,
  deleteSet,
  exportBackup,
  getProgress,
  libraryUnreadable,
  loadAccountData,
  loadData,
  loadOrAdoptOwnerVaultData,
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
} from './lib/store';
import { recordBestMatch } from './lib/sync-core';
import { DeckEditor, TextEditor } from './components/DeckEditor';
import { DeckPage } from './components/DeckPage';
import { Home } from './components/Home';
import { NewDeck } from './components/NewDeck';
import { SharedDeck } from './components/SharedDeck';
import { SyncMenu } from './components/SyncMenu';

const APP_NAME = 'Flashcards';
const SYNC_FLAG_KEY = 'recall.sync.on';

function syncFlag(): boolean {
  try {
    return localStorage.getItem(SYNC_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

function setSyncFlag(on: boolean) {
  try {
    if (on) localStorage.setItem(SYNC_FLAG_KEY, '1');
    else localStorage.removeItem(SYNC_FLAG_KEY);
  } catch {
    /* storage blocked */
  }
}

type Route =
  | { view: 'home' }
  | { view: 'new' }
  | { view: 'type-cards' }
  | { view: 'add'; packed: string }
  | { view: 'edit'; id: string }
  | { view: 'deck'; id: string; mode: Mode; card?: number };

/** Names used in links from earlier versions. */
const OLD_MODES: Record<string, Mode> = { blanks: 'type', notes: 'list' };

function parseHash(): Route {
  const parts = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'set' && parts[1]) {
    const mode = OLD_MODES[parts[2]] ?? ((MODES as readonly string[]).includes(parts[2]) ? (parts[2] as Mode) : 'cards');
    const card = parts[3] === undefined ? NaN : Number(parts[3]);
    return { view: 'deck', id: parts[1], mode, card: Number.isInteger(card) && card >= 0 ? card : undefined };
  }
  if (parts[0] === 'edit' && parts[1]) return { view: 'edit', id: parts[1] };
  if (parts[0] === 'add' && parts[1]) return { view: 'add', packed: parts[1] };
  if (parts[0] === 'new') return { view: parts[1] === 'cards' ? 'type-cards' : 'new' };
  return { view: 'home' };
}

function navigate(hash: string) {
  window.location.hash = hash;
}

function saveFile(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

const THEMES: Record<Theme, string> = { auto: 'same as your device', light: 'light', dark: 'dark' };
const NO_SPACE = 'This browser has no space left for your decks, so the last change won’t be kept. Download a backup, then remove a deck with pictures.';

export default function App() {
  const activeAccountRef = useRef<string | null>(readActiveAccountId());
  /** Stored decks that can't be read are never written over. */
  const lockedRef = useRef(libraryUnreadable(activeAccountRef.current));
  /** Tidies the owner's library once he is signed in. */
  const curateRef = useRef<((data: AppData) => AppData) | null>(null);
  const [data, setData] = useState<AppData>(() => (activeAccountRef.current ? loadAccountData(activeAccountRef.current) : loadData()));
  const dataRef = useRef(data);
  dataRef.current = data;
  const [route, setRoute] = useState<Route>(parseHash);
  const [draft, setDraft] = useState<{ title: string; cards: DeckCard[] }>({ title: '', cards: [] });
  const [notice, setNotice] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(lockedRef.current ? 'Your saved decks couldn’t be read, so nothing new will be saved over them. Restore a backup in another browser, or clear this site’s data to start fresh.' : null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({ state: 'off' });
  const cloudRef = useRef<CloudEngine | null>(null);

  const bootCloud = async (): Promise<CloudEngine> => {
    const [{ startCloud }, { ensureQuizletLibrary }] = await Promise.all([import('./lib/cloud'), import('./lib/quizlet-library')]);
    const engine = startCloud({
      onStatus: setSyncStatus,
      onAccount: (vaultId, legacyUid) => {
        const previous = activeAccountRef.current;
        curateRef.current = ensureQuizletLibrary;
        if (previous === vaultId) {
          const next = ensureQuizletLibrary(dataRef.current);
          dataRef.current = next;
          setData(next);
          return next;
        }
        if (previous) saveAccountData(previous, dataRef.current);
        const next = ensureQuizletLibrary(loadOrAdoptOwnerVaultData(vaultId, legacyUid, previous, dataRef.current));
        activeAccountRef.current = vaultId;
        writeActiveAccountId(vaultId);
        dataRef.current = next;
        setData(next);
        return next;
      },
      onRemote: (fold) => setData((d) => ensureQuizletLibrary(fold(d))),
    });
    cloudRef.current = engine;
    return engine;
  };

  useEffect(() => {
    if (syncFlag()) void bootCloud();
  }, []);

  const enableSync = async () => {
    setSyncFlag(true);
    await (await bootCloud()).signIn();
  };

  const switchSyncAccount = async () => {
    setSyncFlag(true);
    await (await bootCloud()).switchAccount();
  };

  const disableSync = async () => {
    const accountId = activeAccountRef.current;
    if (accountId && offlineLibraryWrite(accountId, dataRef.current) === 'account') saveAccountData(accountId, dataRef.current);
    curateRef.current = null;
    setSyncFlag(false);
    setSyncStatus({ state: 'off' });
    await cloudRef.current?.signOut();
  };

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Somebody else's Google account: put the owner's decks away and go back to the ones made in this browser.
  useEffect(() => {
    if (!syncStatus.wrongAccount) return;
    curateRef.current = null;
    if (!activeAccountRef.current) return;
    activeAccountRef.current = null;
    setData(loadData());
  }, [syncStatus.wrongAccount]);

  useEffect(() => {
    if (lockedRef.current) return;
    const accountId = activeAccountRef.current;
    const curated = curateRef.current ? curateRef.current(data) : data;
    if (curated !== data) {
      setData(curated);
      return;
    }
    const target = curateRef.current && accountId ? 'account' : offlineLibraryWrite(accountId, data);
    const saved = target === 'skip' || (target === 'account' && accountId ? saveAccountData(accountId, data) : saveData(data));
    setWarning(saved ? null : NO_SPACE);
    if (curateRef.current) cloudRef.current?.push(data);
  }, [data]);

  useEffect(() => {
    const root = document.documentElement;
    if (data.theme === 'auto') delete root.dataset.theme;
    else root.dataset.theme = data.theme;
  }, [data.theme]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(id);
  }, [notice]);

  const cardCache = useRef(new Map<string, TermCard[]>());
  const cardsOf = (deck: StudySet): TermCard[] => {
    const key = `${deck.id}:${deck.updatedAt}`;
    let cards = cardCache.current.get(key);
    if (!cards) {
      cards = extractStudyMaterial(deck.markdown).terms;
      cardCache.current.set(key, cards);
    }
    return cards;
  };

  const decks = useMemo(() => data.sets.filter((set) => !isPaperSetId(set.id)), [data.sets]);
  const activeId = route.view === 'deck' || route.view === 'edit' ? route.id : null;
  const active = activeId ? decks.find((deck) => deck.id === activeId) : undefined;

  useEffect(() => {
    if (activeId && !active) navigate('/');
  }, [activeId, active]);

  useEffect(() => {
    document.title = active ? `${active.title} - ${APP_NAME}` : APP_NAME;
  }, [active]);

  const addDeck = (title: string, cards: DeckCard[]) => {
    const deck = createSet(title, deckMarkdown(title, cards), nextDataTimestamp(dataRef.current));
    setData((d) => upsertSet(d, deck));
    navigate(`/set/${deck.id}/cards`);
  };

  const updateDeck = (deck: StudySet, changes: Partial<StudySet>) => {
    setData((d) => upsertSet(d, { ...(d.sets.find((set) => set.id === deck.id) ?? deck), ...changes, updatedAt: nextDataTimestamp(d) }));
    navigate(`/set/${deck.id}/cards`);
  };

  const removeDeck = (deck: StudySet) => {
    const synced = syncStatus.state !== 'off' && syncStatus.state !== 'error';
    if (!window.confirm(`Remove “${deck.title}”${synced ? ' from all your devices' : ''}? This can’t be undone.`)) return;
    setData((d) => deleteSet(d, deck.id, nextDataTimestamp(d)));
    navigate('/');
  };

  const shareDeck = async (deck: StudySet) => {
    const cards = cardsOf(deck);
    if (cards.length === 0) return setNotice('Add a card before sharing this deck.');
    let link: string;
    try {
      link = `${window.location.origin}${import.meta.env.BASE_URL}#/add/${await packDeck(deck.title, cards)}`;
    } catch {
      return setNotice('This browser can’t make share links. Download the deck and send the file instead.');
    }
    if (link.length > MAX_LINK) return setNotice('This deck is too long to fit in a link. Download it and send the file instead.');
    const pictures = cards.some((card) => card.images?.length || card.figure) ? ' Pictures aren’t included.' : '';
    if (await copyText(link)) setNotice(`Link copied. Whoever opens it can add this deck to their own.${pictures}`);
    else window.prompt('Copy this link:', link);
  };

  const downloadDeck = (deck: StudySet) => {
    saveFile(`${deck.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'deck'}.csv`, `\uFEFF${deckCsv(cardsOf(deck))}`, 'text/csv');
  };

  const downloadBackup = () => {
    const now = new Date();
    const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    saveFile(`flashcards-${day}.json`, exportBackup(data, decks, now.getTime()), 'application/json');
  };

  const restoreBackup = async (file: File) => {
    try {
      const backup = readBackup(await file.text());
      const have = new Set(decks.map((deck) => `${deck.title}\n${deck.markdown}`));
      const added = backup.filter((deck) => !have.has(`${deck.title}\n${deck.markdown}`));
      setData((d) => added.reduce((all, deck) => {
        const set = createSet(deck.title, deck.markdown, nextDataTimestamp(all));
        return withProgress(upsertSet(all, set), set.id, deck.progress);
      }, d));
      const skipped = backup.length - added.length;
      setNotice(`Added ${added.length} ${added.length === 1 ? 'deck' : 'decks'}.${skipped > 0 ? ` ${skipped} ${skipped === 1 ? 'was' : 'were'} already here.` : ''}`);
    } catch (error) {
      setNotice((error as Error)?.message || 'That file could not be read.');
    }
  };

  const themeIcon = data.theme === 'light' ? <Sun size={16} aria-hidden /> : data.theme === 'dark' ? <Moon size={16} aria-hidden /> : <Monitor size={16} aria-hidden />;

  const page = () => {
    if (route.view === 'add') return <SharedDeck packed={route.packed} onAdd={addDeck} onCancel={() => navigate('/')} />;
    if (route.view === 'type-cards') {
      return <DeckEditor heading="New deck" title={draft.title} cards={draft.cards} onSave={addDeck} onCancel={() => navigate('/')} />;
    }
    if (route.view === 'edit' && active) {
      if (!isCardDeck(active.markdown)) {
        return (
          <TextEditor
            key={active.id}
            title={active.title}
            markdown={active.markdown}
            onSave={(markdown) => updateDeck(active, { markdown: isExamSetId(active.id) ? markExamImport(markdown) : markdown })}
            onCancel={() => navigate(`/set/${active.id}/cards`)}
          />
        );
      }
      return (
        <DeckEditor
          key={active.id}
          heading="Edit deck"
          title={active.title}
          cards={cardsOf(active).map(({ term, definition, section, images }) => ({ front: term, back: definition, section, images }))}
          onSave={(title, cards) => updateDeck(active, { title, markdown: deckMarkdown(title, cards) })}
          onCancel={() => navigate(`/set/${active.id}/cards`)}
        />
      );
    }
    if (route.view === 'deck' && active) {
      const change = (step: (progress: ReturnType<typeof getProgress>, now: number) => ReturnType<typeof getProgress>) =>
        setData((d) => withProgress(d, active.id, step(getProgress(d, active.id), nextDataTimestamp(d))));
      return (
        <DeckPage
          key={active.id}
          deck={active}
          terms={cardsOf(active)}
          progress={getProgress(data, active.id)}
          mode={route.mode}
          startIndex={route.card}
          onMode={(mode, card) => navigate(`/set/${active.id}/${mode}${card === undefined ? '' : `/${card}`}`)}
          onBack={() => navigate('/')}
          onAnswer={(cardId, correct) => change((progress, now) => recordAnswer(progress, cardId, correct, now))}
          onToggleStar={(cardId) => change((progress, now) => toggleStar(progress, cardId, now))}
          onBestTime={(ms) => change((progress, now) => recordBestMatch(progress, ms, now))}
          onEdit={() => navigate(`/edit/${active.id}`)}
          onShare={() => void shareDeck(active)}
          onDownload={() => downloadDeck(active)}
          onRemove={() => removeDeck(active)}
        />
      );
    }
    const editDraft = (title: string, cards: DeckCard[]) => {
      setDraft({ title, cards });
      navigate('/new/cards');
    };
    if (decks.length === 0 || route.view === 'new') {
      return <NewDeck first={decks.length === 0} onSave={addDeck} onEdit={editDraft} onCancel={decks.length > 0 ? () => navigate('/') : undefined} onRestore={decks.length === 0 ? (file) => void restoreBackup(file) : undefined} />;
    }
    return (
      <Home
        data={data}
        decks={decks}
        cardsOf={cardsOf}
        onOpen={(deck) => navigate(`/set/${deck.id}/cards`)}
        onNew={() => navigate('/new')}
        onEdit={(deck) => navigate(`/edit/${deck.id}`)}
        onShare={(deck) => void shareDeck(deck)}
        onDownload={downloadDeck}
        onRemove={removeDeck}
        onBackup={downloadBackup}
        onRestore={(file) => void restoreBackup(file)}
      />
    );
  };

  return (
    <div className="app">
      <header className="top">
        <a className="brand" href="#/">
          <img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" width="26" height="26" /> {APP_NAME}
        </a>
        <div className="top-actions">
          {syncStatus.state !== 'off' && (
            <SyncMenu status={syncStatus} onEnable={() => void enableSync()} onSignOut={() => void disableSync()} onSwitchAccount={() => void switchSyncAccount()} />
          )}
          <button
            type="button"
            className="btn btn-plain"
            title={`Theme: ${THEMES[data.theme]}`}
            aria-label={`Theme: ${THEMES[data.theme]}. Change it.`}
            onClick={() => setData((d) => ({ ...d, theme: d.theme === 'auto' ? 'light' : d.theme === 'light' ? 'dark' : 'auto' }))}
          >
            {themeIcon} Theme
          </button>
        </div>
      </header>

      <main>
        {warning && <p className="notice notice-warning" role="alert">{warning}</p>}
        {notice && <p className="notice" role="status">{notice}</p>}
        {page()}
      </main>

      <footer>
        <a href={`${import.meta.env.BASE_URL}documentation/`}>Help</a>
        <a href="https://harsh.bet/">Other apps</a>
        {syncStatus.state === 'off' && (
          <button type="button" onClick={() => void enableSync()} title="Sync between devices is only set up for the site owner">Owner sign-in</button>
        )}
      </footer>
    </div>
  );
}
