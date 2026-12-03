import { describe, expect, it } from 'vitest';
import { generateBreadCase, assessVerdict, question, roots, type CaseState } from './bread.js';

describe('the bread mystery', () => {
  const data = generateBreadCase();
  const start = (): CaseState => ({ asked: [], verdict: null });
  const ask = (state: CaseState, id: string) => question(data, state, id);
  it('is deterministic and uses a frozen engine snapshot', () => {
    expect(generateBreadCase()).toEqual(data);
    for (const c of data.cards) {
      if (!c.report) continue;
      expect(c.report.step.tick).toBeLessThanOrEqual(data.tick);
      expect(c.report.trail.every(s => s.tick <= c.report!.step.tick)).toBe(true);
      expect(c.report.trail.map(s => s.tick)).toEqual(c.report.trail.map(s => s.tick).sort((a,b) => a-b));
    }
  });
  it('requires actual questions and charges even for empty leads', () => {
    let s = start();
    expect(ask(s, 'invalid')).toBe(s);
    s = ask(s, 'fen:accusation');
    expect(s.asked).toEqual(['fen:accusation']);
    expect(ask(s, 'fen:accusation')).toBe(s);
    for (const id of ['mira:accusation','rosa:accusation','wren:accusation']) s = ask(s,id);
    expect(ask(s, 'ada:account')).toBe(s);
    expect(assessVerdict(data,s,'dismiss',['ada:account','mira:accusation','rosa:accusation']).grade).toBe('unsupported');
    expect(assessVerdict(data,s,'uncertain',['mira:accusation']).grade).toBe('cautious');
  });
  it('reconciles accounts with one recorded root but uncertain remembered origins', () => {
    const mira = data.cards.find(c => c.id === 'mira:accusation')!;
    const rosa = data.cards.find(c => c.id === 'rosa:accusation')!;
    expect(roots(mira.report!)).toEqual(['stranger']);
    expect(roots(rosa.report!)).toEqual(['stranger']);
    expect(rosa.report!.rememberedOrigin).toBe('mira');
    expect(rosa.report!.step.kind).toBe('heard');
    expect(data.cards.find(c=>c.id==='ada:account')!.report!.step.kind).toBe('saw');
  });
  it('accepts a supported dismissal, not a guess or repeated source card', () => {
    let s = start();
    const ids = ['ada:account','mira:accusation','sol:accusation'];
    for(const id of ids) s = ask(s,id);
    expect(assessVerdict(data,s,'dismiss',ids).grade).toBe('supported');
    expect(assessVerdict(data,s,'dismiss',ids.slice(0,1)).grade).toBe('unsupported');
    expect(assessVerdict(data,s,'dismiss',[ids[0]!,ids[1]!,ids[1]!]).grade).toBe('unsupported');
    expect(assessVerdict(data,s,'accuse',ids).grade).toBe('unsupported');
  });
  it('does not mistake an incomplete trail or self-attribution for independent observation', () => {
    const report = data.cards.find(c=>c.id==='rosa:accusation')!.report!;
    expect(roots({...report, trail:[]})).toEqual([]);
    expect(roots({...report, trail:[...report.trail, {kind:'heard', holder:'mira', source:'unknown', tick:3, text:'Untraced source'}]})).toEqual([]);
    expect(roots({...report, rememberedOrigin:'self'})).toEqual(['stranger']);
  });
});
