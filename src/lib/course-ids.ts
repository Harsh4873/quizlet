/** The owner's course decks. Their cards load only after he signs in. */
export const COURSE = 'CSCE 627';

export const EXAM_SET_ID = 'exam-1-627';
export const EXAM_2_SET_ID = 'exam-2-627';
export const EXAM_3_SET_ID = 'exam-3-627';
export const FINAL_SET_ID = 'final-627';

const EXAM_IDS: readonly string[] = [EXAM_SET_ID, EXAM_2_SET_ID, EXAM_3_SET_ID, FINAL_SET_ID];

export function isExamSetId(id: string): boolean {
  return EXAM_IDS.includes(id);
}
