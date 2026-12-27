import type { NoteQuizQuestion, QuizFormat } from '../../types/study.types';

export const FORMAT_LABELS: Record<QuizFormat, string> = {
  multiple_choice: 'Multiple Choice',
  fill_blank: 'Fill in the Blank',
  identification: 'Identification',
  matching: 'Matching Type',
};

export const PAIR_COLORS = [
  { bg: '#FFF1B8', border: '#D99B30', text: '#5C3D12', badge: '1' },
  { bg: '#D5EEDB', border: '#4E8B5A', text: '#245130', badge: '2' },
  { bg: '#E6DDF7', border: '#7A63A8', text: '#422F6B', badge: '3' },
] as const;

export function formatSourceLabel(question: NoteQuizQuestion): string {
  const pageSuffix =
    question.sourcePage !== undefined ? ` · p. ${question.sourcePage}` : '';
  if (question.sourceKind === 'pdf') {
    const origin = question.id.startsWith('ai-') ? 'Gemini' : 'Offline';
    return `PDF (${origin}): ${question.sourceTitle}${pageSuffix}`;
  }
  if (question.sourceKind === 'note') {
    return `Note: ${question.sourceTitle}${pageSuffix}`;
  }
  return `Schedule: ${question.sourceTitle}${pageSuffix}`;
}

/** Deterministic non-identity shuffle for the 3 definition chips */
export function shuffleDefinitions(
  pairs: readonly { id: string; term: string; definition: string }[],
  seedStr: string
): { id: string; definition: string }[] {
  const items = pairs.map((p) => ({ id: p.id, definition: p.definition }));
  if (items.length <= 1) return items;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) | 0;
  }
  const offset = (Math.abs(hash) % (items.length - 1)) + 1;
  return [...items.slice(offset), ...items.slice(0, offset)];
}
