import { QUESTION_LIMIT, question, roots, assessVerdict, type BreadCase, type CaseCard, type CaseState, type Verdict } from './bread-rules.js';

const data: BreadCase = JSON.parse(document.querySelector('#case-data')!.textContent!);
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') => {
  const node = document.createElement(tag);
  node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const person = (id: string) => data.villagers.find(v => v.id === id)?.name ?? (id === 'stranger' ? 'The stranger' : id === 'self' ? 'Self (ambiguous)' : id);
const label = (card: CaseCard) => card.topic === 'accusation' ? 'Accusation' : 'Bread account';
const roster = byId('roster'), notebook = byId('notebook'), groups = byId('groups');
const status = byId('status'), result = byId('result'), form = byId<HTMLFormElement>('verdict');
const submit = byId<HTMLButtonElement>('submit'), citationCount = byId('citation-count');
const reset = byId<HTMLButtonElement>('reset');
const back = byId<HTMLButtonElement>('back-to-questions');
let state: CaseState = { asked: [], verdict: null };
const citations = new Set<string>();
const buttons = new Map<string, HTMLButtonElement>();

for (const villager of data.villagers) {
  const row = el('article', '', 'villager');
  const identity = el('div', '', 'identity');
  const badge = el('span', villager.name.slice(0, 1), 'avatar'); badge.setAttribute('aria-hidden', 'true');
  const info = el('div'); info.append(el('h3', villager.name), el('p', villager.role));
  identity.append(badge, info); row.append(identity);
  const actions = el('div', '', 'questions');
  for (const [topic, title] of [['accusation', 'Trace the accusation'], ['account', 'Ask about the bread']] as const) {
    const id = villager.id + ':' + topic;
    const button = el('button', title); button.type = 'button';
    button.setAttribute('aria-label', title + ' — ' + villager.name);
    button.addEventListener('click', () => {
      const next = question(data, state, id);
      if (next === state) return;
      state = next;
      render();
      byId('card-' + id).focus();
    });
    buttons.set(id, button); actions.append(button);
  }
  row.append(actions); roster.append(row);
}

function updateSubmit() {
  citationCount.textContent = citations.size + ' cited';
  submit.disabled = !!state.verdict || !citations.size || !form.querySelector('input[name="decision"]:checked');
}
function makeCard(card: CaseCard, index: number) {
  const article = el('article', '', 'evidence'); article.id = 'card-' + card.id; article.tabIndex = -1;
  const meta = el('div', '', 'evidence-meta');
  meta.append(el('span', 'E' + (index + 1), 'index'), el('span', label(card), 'eyebrow'));
  article.append(meta, el('h3', person(card.person)));
  const report = card.report;
  if (!report) article.append(el('p', 'No recorded account on this question.', 'muted'));
  else {
    const origin = roots(report);
    const direct = report.step.kind === 'saw';
    const missing = !direct && (origin.length !== 1 || report.rememberedOrigin !== origin[0]);
    article.append(el('span', direct ? (report.step.tick === 0 ? 'Firsthand · participant' : 'Firsthand · observation') : missing ? 'Hearsay · source memory uncertain' : 'Hearsay', 'tag ' + (direct ? 'direct' : 'hearsay')));
    article.append(el('p', card.claim ?? '', 'claim'));
    article.append(el('p', direct ? (report.step.tick === 0 ? 'Direct account from a participant, recorded as firsthand knowledge in the village dossier.' : 'Direct observation recorded by the simulation.') : 'Heard from ' + person(report.step.source) + '.', 'muted'));
    if (origin.length !== 1) article.append(el('p', origin.length ? 'Multiple recorded roots; independence is uncertain.' : 'Incomplete recorded trail; origin unknown.', 'muted'));
    if (!direct) article.append(el('p', 'Remembered attribution: ' + person(report.rememberedOrigin) + '. ' +
      (missing ? 'Earlier origin not reliably remembered (forgotten, distorted or never passed on).' : 'This matches the recorded root.'), 'muted'));
    const details = el('details');
    details.append(el('summary', 'Recorded trail · ' + (report.trail.length + 1) + ' steps'));
    const list = el('ol', '', 'trail');
    for (const step of [...report.trail, report.step]) list.append(el('li', step.text));
    details.append(list); article.append(details);
  }
  const cite = el('label', '', 'cite'); const check = el('input'); check.type = 'checkbox';
  check.checked = citations.has(card.id); check.disabled = !!state.verdict;
  check.addEventListener('change', () => { if (check.checked) citations.add(card.id); else citations.delete(card.id); updateSubmit(); });
  cite.append(check, el('span', 'Cite E' + (index + 1) + ' · ' + person(card.person) + ' — ' + label(card))); article.append(cite);
  return article;
}
function render() {
  status.textContent = (QUESTION_LIMIT - state.asked.length) + ' of ' + QUESTION_LIMIT + ' questions left';
  byId('progress').textContent = Array.from({ length: QUESTION_LIMIT }, (_, i) => i < state.asked.length ? '●' : '○').join(' ');
  for (const [id, button] of buttons) {
    button.disabled = !!state.verdict || state.asked.length >= QUESTION_LIMIT || state.asked.includes(id);
    if (state.asked.includes(id)) button.textContent = 'Asked';
    else button.textContent = id.endsWith(':accusation') ? 'Trace the accusation' : 'Ask about the bread';
  }
  back.hidden = !!state.verdict || state.asked.length >= QUESTION_LIMIT || !state.asked.length;
  const found = state.asked.map(id => data.cards.find(card => card.id === id)!);
  notebook.replaceChildren();
  if (!found.length) notebook.append(el('p', 'The board is empty. Question a villager to pin their account here.', 'empty'));
  else found.forEach((card, index) => notebook.append(makeCard(card, index)));

  groups.replaceChildren();
  const grouped = new Map<string, { card: CaseCard; index: number }[]>();
  found.forEach((card, index) => {
    if (!card.report) return;
    const origin = roots(card.report);
    if (origin.length !== 1) return;
    const key = card.topic + '|' + origin[0];
    const items = grouped.get(key) ?? []; items.push({ card, index }); grouped.set(key, items);
  });
  if (!grouped.size) groups.append(el('p', 'Recorded roots appear as accounts are collected.', 'muted'));
  for (const [key, items] of grouped) {
    const [topic, origin] = key.split('|') as [string, string];
    const group = el('div', '', 'origin');
    group.append(el('p', (topic === 'accusation' ? 'Accusation' : 'Bread account') + ' · recorded root', 'eyebrow'));
    group.append(el('strong', person(origin), 'origin-root'));
    const branches = el('ul', '', 'branches');
    for (const {card, index} of items) branches.append(el('li', 'E' + (index + 1) + ' · ' + person(card.person) + (card.report!.step.kind === 'saw' ? ' (firsthand)' : ' via ' + person(card.report!.step.source))));
    group.append(branches, el('p', items.length > 1 ? items.length + ' reports, one recorded root. Not independent corroboration.' : 'One collected report; independence not established.', 'muted'));
    groups.append(group);
  }
  updateSubmit();
}
back.addEventListener('click', () => {
  [...buttons.values()].find(button => !button.disabled)?.focus();
});
form.addEventListener('change', updateSubmit);
form.addEventListener('submit', event => {
  event.preventDefault();
  if (submit.disabled || state.verdict) return;
  const decision = new FormData(form).get('decision') as Verdict;
  const assessment = assessVerdict(data, state, decision, [...citations]);
  state = { ...state, verdict: decision };
  form.querySelectorAll<HTMLInputElement>('input').forEach(input => { input.disabled = true; });
  render();
  result.hidden = false;
  result.replaceChildren(el('p', 'Case closed', 'eyebrow'), el('h2', assessment.grade === 'supported' ? 'A well-supported verdict' : assessment.grade === 'cautious' ? 'A cautious verdict' : 'Evidence does not support the verdict'),
    el('p', assessment.explanation), el('p', 'What happened in this fictional case: ' + data.resolution));
  result.focus();
});
reset.addEventListener('click', () => {
  state = { asked: [], verdict: null }; citations.clear(); form.reset();
  form.querySelectorAll<HTMLInputElement>('input').forEach(input => { input.disabled = false; });
  result.hidden = true; result.replaceChildren(); render();
  buttons.values().next().value?.focus();
});
render();
