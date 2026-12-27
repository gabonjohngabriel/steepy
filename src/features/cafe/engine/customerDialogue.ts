import type  { TaskOrder } from '@/features/wellness/types';
import { TASK_TYPE_LABEL, friendlyDue } from '@/features/wellness/engine';
import { calmBand } from '@/shared/utils/calm';

export interface CustomerLine {
  text: string;
  /** True when Calm is low and the customer suggests a 60s breathing break. */
  suggestsBreathing: boolean;
}

type Urgency = 'soon' | 'later';

const TEMPLATES: Record<TaskOrder['type'], Record<Urgency, readonly string[]>> = {
  activity: {
    soon: ['I have "{title}" {due}. Could you pour me something while I get ready?'],
    later: ['"{title}" is coming up {due}. A warm cup first, please?'],
  },
  quiz: {
    soon: ['Quiz alert: "{title}" is {due}! Pick the right module and we will do a quick Focus Sip.'],
    later: ['"{title}" is {due}. A calm Focus Sip now keeps the stress away later.'],
  },
  exam: {
    soon: ['Exam {due}: "{title}". Let us open the module and sip through it together.'],
    later: ['"{title}" is {due}. Early and steady wins. Which module shall we open?'],
  },
  review: {
    soon: ['I planned "{title}" {due}. Can we review the module over a Focus Sip?'],
    later: ['"{title}" is {due}. Let us skim the module while the tea steeps.'],
  },
  deadline: {
    soon: ['"{title}" is due {due}. Mark it done once you have handed it in, and I will tip you in Beans!'],
    later: ['"{title}" is due {due}. Plenty of time, but a nudge helps. Done yet?'],
  },
};

const BREATHING_LINES: readonly string[] = [
  'You look a little frazzled. How about a 60 second breathing break first?',
  'The café feels dim today. Shall we take one slow breath together before the next task?',
];

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/** Deterministic scripted dialogue keyed by (task type, urgency, Calm band). No LLM. */
export function buildCustomerLine(order: TaskOrder, now: Date, calm: number): CustomerLine {
  const dueMs = new Date(order.due).getTime();
  const urgency: Urgency = dueMs - now.getTime() <= 24 * 60 * 60 * 1000 ? 'soon' : 'later';
  const pool = TEMPLATES[order.type][urgency];
  const template = pool[hash(order.eventId) % pool.length];
  const task = template
    .replace('{title}', order.title)
    .replace('{due}', friendlyDue(order.due, now));
  const label = TASK_TYPE_LABEL[order.type];

  if (calmBand(calm) === 'low') {
    const breathing = BREATHING_LINES[hash(order.eventId + label) % BREATHING_LINES.length];
    return { text: `${breathing} (Then: ${task})`, suggestsBreathing: true };
  }
  return { text: task, suggestsBreathing: false };
}
