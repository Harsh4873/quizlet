import type { AppData } from '../model';

/** Papers saved by Paper reader, which shares the owner's library. */
const PAPER_PREFIX = 'paper-';

const IMPORT_MARKER = 'quizlet-import: user';

/** An explicit user import survives the bundled exam fallback on reload and sync. */
export function markExamImport(markdown: string): string {
  if (hasExamImportMarker(markdown)) return markdown;
  const frontMatter = markdown.match(/^---\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)(?:\r?\n|$)/);
  if (frontMatter) {
    return markdown.replace(frontMatter[0], `---\n${IMPORT_MARKER}\n${frontMatter[1]}\n---\n`);
  }
  return `---\n${IMPORT_MARKER}\n---\n\n${markdown}`;
}

export function hasExamImportMarker(markdown: string): boolean {
  const frontMatter = markdown.match(/^---\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)(?:\r?\n|$)/);
  return Boolean(frontMatter && /^quizlet-import:\s*user\s*$/m.test(frontMatter[1]));
}

export function isPaperSetId(setId: string): boolean {
  return setId.startsWith(PAPER_PREFIX);
}

/** Where changes go while nobody is signed in. An emptied account library is never written over its saved copy. */
export function offlineLibraryWrite(accountId: string | null, data: AppData): 'account' | 'device' | 'skip' {
  if (!accountId) return 'device';
  return data.sets.length > 0 ? 'account' : 'skip';
}
