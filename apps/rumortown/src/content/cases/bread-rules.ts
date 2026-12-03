import type { EvidenceReport } from '../../sim/types.js';

export const QUESTION_LIMIT = 4;
export type Topic = 'accusation' | 'account';
export type Verdict = 'dismiss' | 'accuse' | 'uncertain';
export interface CaseCard {
  id: string;
  person: string;
  topic: Topic;
  claim: string | null;
  report: EvidenceReport | null;
}
export interface BreadCase {
  seed: number;
  tick: number;
  resolution: string;
  villagers: { id: string; name: string; role: string }[];
  cards: CaseCard[];
}

/** The board groups recorded roots, not a character's possibly incomplete attribution. */
export function roots(report: EvidenceReport): string[] {
  const origins = new Set<string>();
  const reached = new Set<string>();
  for (const step of [...report.trail, report.step]) {
    if (step.kind === 'saw') origins.add(step.holder);
    else if (step.source === 'stranger') origins.add('stranger');
    // An unnamed or untraced source could be an additional root. Do not collapse
    // a partially recorded chain to a seemingly certain single source.
    else if (!reached.has(step.source)) return [];
    reached.add(step.holder);
  }
  return [...origins].sort();
}

export interface CaseState { asked: string[]; verdict: Verdict | null }
export function question(data: BreadCase, state: CaseState, id: string): CaseState {
  if (state.verdict || state.asked.length >= QUESTION_LIMIT || state.asked.includes(id) || !data.cards.some(c => c.id === id)) return state;
  return { ...state, asked: [...state.asked, id] };
}

export function assessVerdict(data: BreadCase, state: CaseState, verdict: Verdict, citations: string[]) {
  const found = data.cards.filter(c => state.asked.includes(c.id));
  const selected = found.filter(c => citations.includes(c.id));
  const valid = citations.length > 0 && selected.length === new Set(citations).size && selected.length === citations.length;
  const supports = (cards: CaseCard[]) => {
    const participant = cards.some(c => c.topic === 'account' && c.person !== 'tom' && c.report?.step.kind === 'saw');
    const accusations = cards.filter(c => c.topic === 'accusation' && c.report && roots(c.report).join() === 'stranger');
    return participant && new Set(accusations.map(c => c.person)).size >= 2;
  };
  const grade = !valid ? 'unsupported' : verdict === 'dismiss' && supports(selected) ? 'supported'
    : verdict === 'uncertain' && !supports(found) ? 'cautious' : 'unsupported';
  return { grade, explanation: grade === 'supported'
    ? 'You found firsthand testimony from someone other than Tom, and traced two accusation reports to the same unsupported source.'
    : grade === 'cautious' ? 'You resisted drawing a conclusion beyond the evidence you collected.'
    : 'Your cited evidence does not justify that verdict. Look for firsthand testimony and trace two different accusation reports before dismissing the claim.' };
}
