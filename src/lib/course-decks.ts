import { EXAM_2_SET_ID, EXAM_3_SET_ID, EXAM_SET_ID, FINAL_SET_ID } from './course-ids';
import examMarkdown from './exam-1.md?raw';
import exam2Markdown from './exam-2.md?raw';
import exam3Markdown from './exam-3.md?raw';
import finalMarkdown from './final.md?raw';

export * from './course-ids';

export const EXAM_SET_TITLE = 'Exam 1';
export const EXAM_MARKDOWN = examMarkdown;
export const EXAM_2_SET_TITLE = 'Exam 2';
export const EXAM_2_MARKDOWN = exam2Markdown;
export const EXAM_3_SET_TITLE = 'Exam 3';
export const EXAM_3_MARKDOWN = exam3Markdown;
export const FINAL_SET_TITLE = 'Final exam';
export const FINAL_MARKDOWN = finalMarkdown;

export const EXAM_DECKS = [
  { id: EXAM_SET_ID, title: EXAM_SET_TITLE, markdown: EXAM_MARKDOWN },
  { id: EXAM_2_SET_ID, title: EXAM_2_SET_TITLE, markdown: EXAM_2_MARKDOWN },
  { id: EXAM_3_SET_ID, title: EXAM_3_SET_TITLE, markdown: EXAM_3_MARKDOWN },
  { id: FINAL_SET_ID, title: FINAL_SET_TITLE, markdown: FINAL_MARKDOWN },
] as const;
