import { describe, expect, it } from 'vitest';
// @ts-expect-error Node built-ins run in tests; the app has browser typings.
import { readFileSync, writeFileSync } from 'node:fs';
// @ts-expect-error Node built-ins run in tests; the app has browser typings.
import { createHash } from 'node:crypto';
// @ts-expect-error Node built-ins run in tests; the app has browser typings.
import { fileURLToPath } from 'node:url';
// @ts-expect-error Node built-ins run in tests; the app has browser typings.
import { env } from 'node:process';
import { build } from 'vite';
import { generateBreadCase } from './bread.js';

const template = new URL('./mystery.template.html', import.meta.url);
const demo = new URL('../../../public/mystery.html', import.meta.url);
const headers = new URL('../../../public/_headers', import.meta.url);
const read = (url: URL) => readFileSync(url, 'utf8') as string;

describe('standalone case file', () => {
  it('matches the real engine, client, template and exact script hash', async () => {
    const output = await build({
      configFile: false, publicDir: false, logLevel: 'silent',
      build: {
        write: false, minify: false, target: 'es2022', modulePreload: false,
        lib: { entry: fileURLToPath(new URL('./bread-client.ts', import.meta.url)), name: 'Mystery', formats: ['iife'] },
      },
    });
    if (!Array.isArray(output) || output.length !== 1 || output[0]!.output.length !== 1) throw new Error('Expected one offline script');
    const chunk = output[0]!.output[0]!;
    if (chunk.type !== 'chunk') throw new Error('Expected a script');
    const script = chunk.code.replace(/<\/script/gi, '<\\/script');
    const hash = 'sha256-' + createHash('sha256').update(script).digest('base64');
    const fixture = JSON.stringify(generateBreadCase()).replace(/</g, '\\u003c');
    const expected = read(template).replace('CASE_DATA', () => fixture).replace('CLIENT_SCRIPT', () => script).replace('HASH', hash);
    const expectedHeaders = read(headers).replace(/script-src ([^;]+)/, (_: string, sources: string) =>
      'script-src ' + sources.replace(/ 'sha256-[^']+'/g, '') + " '" + hash + "'");
    if (env.MYSTERY_UPDATE === '1') {
      writeFileSync(demo, expected);
      writeFileSync(headers, expectedHeaders);
    }
    expect(read(demo)).toBe(expected);
    expect(read(headers)).toBe(expectedHeaders);
  });

  it('has no network resources, executable imports or network APIs, and denies connections', () => {
    const html = read(demo);
    expect(html).toContain("default-src 'none'");
    expect(html).toContain("connect-src 'none'");
    expect(html).toContain("form-action 'none'");
    expect(html).not.toMatch(/\b(?:src|srcset|poster|action)\s*=/i);
    expect([...html.matchAll(/\bhref="([^"]+)"/g)].map(m => m[1])).toEqual([
      expect.stringMatching(/^data:image\/svg\+xml,/), './',
    ]);
    expect(html).not.toMatch(/@import|url\s*\(|\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\s*\(|\bimport\s*\(/);
    expect(html).not.toMatch(/\.innerHTML\b|\.outerHTML\b|insertAdjacentHTML|document\.write\s*\(/);
    const data = JSON.parse(html.match(/<script type="application\/json" id="case-data">([\s\S]*?)<\/script>/)![1]!);
    expect(data).toEqual(generateBreadCase());
    // The answer and unasked witness accounts exist only as inert data, not visible markup.
    const visibleMarkup = html.replace(/<script\b[\s\S]*?<\/script>/g, '');
    expect(visibleMarkup).not.toContain(data.resolution);
    expect(visibleMarkup).not.toContain('Tom took bread to Ada');
  });
});
