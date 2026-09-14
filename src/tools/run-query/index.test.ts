import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handler, schema } from './index.js';

vi.mock('../../actual-api.js', () => ({
  runAqlQuery: vi.fn(),
}));

import { runAqlQuery } from '../../actual-api.js';

describe('run-query tool', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('schema', () => {
    it('should have correct name and description', () => {
      expect(schema.name).toBe('run-query');
      expect(schema.description).toContain('ActualQL');
      expect(schema.description).toContain('cents');
    });

    it('should require only table', () => {
      expect(schema.inputSchema.type).toBe('object');
      expect(schema.inputSchema.required).toEqual(['table']);
    });
  });

  describe('handler - happy path', () => {
    it('should pass the spec through and unwrap data', async () => {
      const rows = [{ id: 't1', amount: -1050 }];
      vi.mocked(runAqlQuery).mockResolvedValue({ data: rows, dependencies: ['transactions'] });

      const result = await handler({
        table: 'transactions',
        filter: { amount: { $lt: 0 } },
        select: ['id', 'amount'],
        orderBy: { date: 'desc' },
        limit: 10,
      });

      expect(runAqlQuery).toHaveBeenCalledWith({
        table: 'transactions',
        filter: { amount: { $lt: 0 } },
        select: ['id', 'amount'],
        orderBy: { date: 'desc' },
        limit: 10,
      });
      expect(result.isError).toBeFalsy();
      const text = (result.content[0] as { text: string }).text;
      expect(JSON.parse(text)).toEqual(rows);
    });

    it('should return a scalar for calculate queries', async () => {
      vi.mocked(runAqlQuery).mockResolvedValue({ data: -123456, dependencies: [] });

      const result = await handler({ table: 'transactions', calculate: { $sum: '$amount' } });

      const text = (result.content[0] as { text: string }).text;
      expect(JSON.parse(text)).toBe(-123456);
    });
  });

  describe('handler - edge cases', () => {
    it('should return the raw result when it is not wrapped in data', async () => {
      vi.mocked(runAqlQuery).mockResolvedValue([{ id: 'p1' }]);

      const result = await handler({ table: 'payees' });

      const text = (result.content[0] as { text: string }).text;
      expect(JSON.parse(text)).toEqual([{ id: 'p1' }]);
    });
  });

  describe('handler - errors', () => {
    it('should reject arguments without a table', async () => {
      const result = await handler({ filter: {} });

      expect(result.isError).toBe(true);
      expect(runAqlQuery).not.toHaveBeenCalled();
    });

    it('should reject a non-integer limit', async () => {
      const result = await handler({ table: 'transactions', limit: 2.5 });

      expect(result.isError).toBe(true);
      expect(runAqlQuery).not.toHaveBeenCalled();
    });

    it('should surface API errors', async () => {
      vi.mocked(runAqlQuery).mockRejectedValue(new Error('Unknown table: nope'));

      const result = await handler({ table: 'nope' });

      expect(result.isError).toBe(true);
      const text = (result.content[0] as { text: string }).text;
      expect(text).toContain('Unknown table');
    });
  });
});
