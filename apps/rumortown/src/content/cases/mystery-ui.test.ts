/** Exercise the script embedded in the committed demo, not a second implementation of the UI. */
import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error Node test runner, browser app typings.
import { readFileSync } from 'node:fs';
// @ts-expect-error Node test runner, browser app typings.
import { runInNewContext } from 'node:vm';
import { TestElement } from '../../ui/whisper-dom.fixture.js';

const html: string = readFileSync(new URL('../../../public/mystery.html', import.meta.url), 'utf8');
const embedded = html.match(/<script type="application\/json" id="case-data">([\s\S]*?)<\/script>/)![1]!;
const script = html.match(/<script>([\s\S]*?)<\/script>/)![1]!;

class CaseElement extends TestElement {
  id = '';
  className = '';
  type = '';
  tabIndex = 0;
  focused = false;
  append(...children: CaseElement[]) { children.forEach(child => this.appendChild(child)); }
  override matches(selector: string): boolean {
    if (selector === 'input[name="decision"]:checked') return this.tagName === 'input' && this.type === 'radio' && this.checked;
    return super.matches(selector);
  }
  override focus() { this.focused = true; }
  reset() { this.querySelectorAll<CaseElement>('input').forEach(e => { e.checked = false; }); }
  descendants(): CaseElement[] { return [this, ...this.children.flatMap(c => (c as CaseElement).descendants())]; }
}

function play() {
  const body = new CaseElement('body');
  for (const id of ['case-data','roster','notebook','groups','status','result','verdict','submit','citation-count','reset','progress','back-to-questions']) {
    const node = new CaseElement(id === 'verdict' ? 'form' : 'div');
    node.id = id; body.append(node);
  }
  const get = (id: string) => body.descendants().find(node => node.id === id)!;
  get('case-data').textContent = embedded;
  get('result').hidden = true;
  for (const value of ['accuse','dismiss','uncertain']) {
    const input = new CaseElement('input'); input.type = 'radio'; input.value = value; get('verdict').append(input);
  }
  const forbidden = vi.fn(() => { throw new Error('Network attempted by the mystery'); });
  runInNewContext(script, {
    document: { createElement: (tag: string) => new CaseElement(tag),
      getElementById: get, querySelector: (selector: string) => get(selector.slice(1)) },
    FormData: class { get() { return get('verdict').querySelector<CaseElement>('input[name="decision"]:checked')?.value; } },
    fetch: forbidden, XMLHttpRequest: forbidden, WebSocket: forbidden, EventSource: forbidden,
    navigator: { sendBeacon: forbidden },
  });
  const button = (label: string) => get('roster').querySelectorAll<CaseElement>('button').find(b => b.getAttribute('aria-label') === label)!;
  const click = (node: CaseElement) => node.dispatchEvent(new Event('click'));
  const ask = (label: string) => click(button(label));
  const cite = (id: string) => {
    const input = get('card-' + id).querySelector<CaseElement>('input')!;
    input.checked = true; input.dispatchEvent(new Event('change'));
  };
  const decide = (value: string) => {
    get('verdict').querySelectorAll<CaseElement>('input').forEach(r => { r.checked = r.value === value; });
    get('verdict').dispatchEvent(new Event('change'));
    get('verdict').dispatchEvent(new Event('submit', { cancelable: true }));
  };
  return { get, button, click, ask, cite, decide, forbidden };
}

describe('committed mystery UI', () => {
  it('reveals only interviewed accounts, closes with evidence and restarts spoiler-free without network APIs', () => {
    const {get, button, click, ask, cite, decide, forbidden} = play();
    expect(get('notebook').textContent).toContain('board is empty');
    expect(get('result').hidden).toBe(true);
    expect(get('result').textContent).toBe('');
    expect(get('submit').disabled).toBe(true);
    ask('Trace the accusation for Rosa');
    expect(get('notebook').textContent).toContain('Hearsay (source memory uncertain)');
    expect(get('notebook').textContent).not.toContain('Tom took bread to Ada');
    expect(get('card-rosa:accusation').focused).toBe(true);
    expect(button('Trace the accusation for Rosa').disabled).toBe(true);
    click(get('back-to-questions'));
    expect(button('Trace the accusation for Mira').focused).toBe(true);
    ask('Trace the accusation for Sol');
    expect(get('groups').textContent).toContain('2 reports, one recorded root');
    ask('Ask about the bread for Ada');
    expect(get('notebook').textContent).toContain('Firsthand participant account');
    for (const id of ['rosa:accusation','sol:accusation','ada:account']) cite(id);
    decide('dismiss');
    expect(get('result').hidden).toBe(false);
    expect(get('result').textContent).toContain('A well-supported verdict');
    expect(get('result').textContent).toContain('What happened in this fictional case');
    expect(get('result').focused).toBe(true);
    expect(get('roster').querySelectorAll<CaseElement>('button').every(b => b.disabled)).toBe(true);
    click(get('reset'));
    expect(get('result').textContent).toBe('');
    expect(get('result').hidden).toBe(true);
    expect(get('status').textContent).toBe('4 of 4 questions left');
    expect(forbidden).not.toHaveBeenCalled();
  });

  it('charges for empty leads, stops at four questions and accepts justified uncertainty', () => {
    const {get, ask, cite, decide, forbidden} = play();
    ask('Trace the accusation for Fen');
    ask('Trace the accusation for Ada');
    ask('Trace the accusation for Tom');
    ask('Trace the accusation for Wren');
    expect(get('status').textContent).toBe('0 of 4 questions left');
    expect(get('notebook').textContent).toContain('No recorded account');
    expect(get('roster').querySelectorAll<CaseElement>('button').every(b => b.disabled)).toBe(true);
    ask('Ask about the bread for Ada');
    expect(get('notebook').textContent).not.toContain('Firsthand');
    cite('fen:accusation'); cite('wren:accusation');
    decide('uncertain');
    expect(get('result').textContent).toContain('A cautious verdict');
    expect(forbidden).not.toHaveBeenCalled();
  });
});
