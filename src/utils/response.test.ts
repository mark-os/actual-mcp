import { describe, it, expect, afterEach } from 'vitest';
import { getOutputFormat, serialize, successWithJson } from './response.js';

describe('output format', () => {
  const original = process.env.OUTPUT_FORMAT;

  afterEach(() => {
    if (original === undefined) delete process.env.OUTPUT_FORMAT;
    else process.env.OUTPUT_FORMAT = original;
  });

  it('defaults to json', () => {
    delete process.env.OUTPUT_FORMAT;
    expect(getOutputFormat()).toBe('json');
    expect(serialize({ a: 1 })).toBe('{"a":1}');
  });

  it('ignores unknown values', () => {
    process.env.OUTPUT_FORMAT = 'yaml';
    expect(getOutputFormat()).toBe('json');
  });

  it('encodes arrays of uniform objects as TOON tables when enabled', () => {
    process.env.OUTPUT_FORMAT = 'TOON';
    const text = serialize([
      { id: 'a', amount: -100 },
      { id: 'b', amount: 250 },
    ]);
    expect(text).toContain('[2]{id,amount}:');
    expect(text).toContain('a,-100');
    expect(text).not.toContain('{"id"');
  });

  it('routes successWithJson through the configured format', () => {
    process.env.OUTPUT_FORMAT = 'toon';
    const result = successWithJson({ total: 42 });
    expect((result.content[0] as { text: string }).text).toBe('total: 42');
  });

  it('encodes scalars', () => {
    process.env.OUTPUT_FORMAT = 'toon';
    expect(serialize(1036)).toBe('1036');
  });
});
