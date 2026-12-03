/** A small, frozen investigation using the ordinary village and its recorded provenance. */
import { cast, claims } from '../cast/index.js';
import { villageMap } from '../map/index.js';
import { createSimulation } from '../../sim/engine.js';
import { createTalk } from '../../sim/talk/index.js';
import { createWorld, createMover } from '../../sim/world/index.js';
import type { BreadCase } from './bread-rules.js';
export * from './bread-rules.js';

export function generateBreadCase(): BreadCase {
  const seed = 731, tick = 160;
  const sim = createSimulation({ seed, cast, claims, world: { ...createWorld(villageMap), createMover },
    talk: createTalk(cast), interventions: [{ tick: 60, listener: 'mira', claimId: 'tom-stole-bread' }] });
  while (sim.tick < tick) sim.step();
  const villagers = ['mira','wren','rosa','sol','fen','tom','ada','tess'].map(id => {
    const { name, role } = sim.inspect(id);
    return { id, name, role };
  });
  const cards = villagers.flatMap(({ id }) => {
    const { beliefs } = sim.inspect(id, true);
    return (['accusation','account'] as const).map(topic => {
      const belief = beliefs.find(b => b.claimId === (topic === 'accusation' ? 'tom-stole-bread' : 'tom-brought-bread-to-ada'));
      // A concise first account: prioritize firsthand knowledge, otherwise the earliest hearing.
      const report = belief?.evidence?.find(r => r.step.kind === 'saw') ?? belief?.evidence?.[0] ?? null;
      return { id: id + ':' + topic, person: id, topic, claim: report ? belief!.text : null, report };
    });
  });
  const explanation = sim.claims.get('tom-brought-bread-to-ada')!;
  const whisper = sim.events(0).find(e => e.kind === 'whisper' && e.claimId === 'tom-stole-bread');
  if (!whisper || whisper.kind !== 'whisper') throw new Error('Missing case-opening whisper');
  const resolution = explanation.text + '. The allegation began with a stranger’s whisper to ' +
    sim.cast.get(whisper.listener)!.name + '. The recorded rumor trail does not establish theft.';
  return { seed, tick, resolution, villagers, cards };
}
