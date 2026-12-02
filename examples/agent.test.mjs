import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

it('starts the JSON-lines controller directly from the checkout', () => {
  const cwd = fileURLToPath(new URL('../', import.meta.url));
  const output = execFileSync(process.execPath, ['examples/agent.mjs', 'serve'], {
    cwd,
    encoding: 'utf8',
    input: '{"id":1,"tool":"describe","arguments":{}}\n{"id":2,"tool":"observe","arguments":{}}\n',
    timeout: 15_000,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const responses = output.trim().split('\n').map(line => JSON.parse(line));
  expect(responses).toHaveLength(2);
  expect(responses[0]).toMatchObject({ id: 1, result: { tools: expect.arrayContaining([expect.objectContaining({ name: 'whisperStory' })]) } });
  expect(responses[1]).toMatchObject({ id: 2, result: { ok: true, observation: { tick: 0, done: false, creditsUsedUsd: 0 } } });
}, 20_000);
