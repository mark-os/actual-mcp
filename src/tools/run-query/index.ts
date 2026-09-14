// ----------------------------
// RUN QUERY TOOL
// ----------------------------

import { z, toJSONSchema } from 'zod';
import { successWithJson, error, errorFromCatch } from '../../utils/response.js';
import { runAqlQuery } from '../../actual-api.js';
import { type ToolInput, type AqlQuerySpec } from '../../types.js';

const expression = z.record(z.string(), z.unknown());
const expressionOrField = z.union([z.string(), expression]);
const expressionList = z.union([expressionOrField, z.array(expressionOrField)]);

export const RunQueryArgsSchema = z.object({
  table: z
    .string()
    .min(1)
    .describe(
      'Table to query. Common tables: transactions, accounts, categories, category_groups, payees, schedules, rules.'
    ),
  filter: expression
    .optional()
    .describe(
      'Filter conditions as an ActualQL expression object. Field operators: $eq, $ne, $lt, $lte, $gt, $gte, $oneof, $like, $notlike, $regexp. ' +
        'Combine with $and / $or arrays. Joined fields use dot notation, e.g. { "category.name": "Food", "amount": { "$lt": 0 } }.'
    ),
  select: expressionList
    .optional()
    .describe(
      'Fields to return. Strings for columns (joins allowed: "payee.name"), objects for aggregations, e.g. ["date", { "total": { "$sum": "$amount" } }]. Defaults to all columns.'
    ),
  calculate: expressionOrField
    .optional()
    .describe('Return a single aggregate value instead of rows, e.g. { "$sum": "$amount" } or { "$count": "*" }.'),
  groupBy: expressionList.optional().describe('Field(s) to group by when aggregating, e.g. "category.name".'),
  orderBy: expressionList.optional().describe('Sort order, e.g. { "date": "desc" } or ["date", { "amount": "asc" }].'),
  limit: z.number().int().positive().optional().describe('Maximum number of rows to return.'),
  offset: z.number().int().nonnegative().optional().describe('Number of rows to skip (pagination).'),
  options: expression
    .optional()
    .describe('Query options, e.g. { "splits": "inline" | "grouped" | "all" } to control split transaction handling.'),
});

export const schema = {
  name: 'run-query',
  description:
    'Run an arbitrary ActualQL query against the budget. Use for filtering, aggregation, joins, or tables not covered by other tools. ' +
    'All amounts are integer cents (e.g. 1050 = $10.50); dates are YYYY-MM-DD. Returns raw rows or the aggregate value.',
  inputSchema: toJSONSchema(RunQueryArgsSchema) as ToolInput,
};

interface AqlResult {
  data?: unknown;
}

export async function handler(args: unknown): Promise<ReturnType<typeof successWithJson> | ReturnType<typeof error>> {
  const parsed = RunQueryArgsSchema.safeParse(args);
  if (!parsed.success) {
    return error(`Invalid arguments: ${parsed.error.message}`);
  }

  try {
    const result = (await runAqlQuery(parsed.data as AqlQuerySpec)) as AqlResult | undefined;
    // Reason: aqlQuery wraps results as { data, dependencies }; callers only want data.
    return successWithJson(result && result.data !== undefined ? result.data : result);
  } catch (err) {
    return errorFromCatch(err);
  }
}
