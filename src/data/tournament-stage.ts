import { z } from 'zod';
import { scheduleSchema, sourceSchema } from './contracts';

export const entityId = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
export const stagesSchema = z.object({
  source: sourceSchema,
  stages: z.array(z.object({
    id: entityId, name: z.string(), start: z.iso.datetime().nullable(), end: z.iso.datetime().nullable(),
    hasBracket: z.boolean().nullable(), groups: z.array(z.object({ id: entityId, name: z.string() })),
  })),
});
export const standingsSchema = z.object({
  source: sourceSchema,
  tables: z.array(z.object({
    id: entityId, groupId: entityId.nullable(), showDraw: z.boolean(), showPoints: z.boolean(),
    showMapDiff: z.boolean(), showRounds: z.boolean(), rows: z.array(z.object({
      id: entityId, name: z.string(), win: z.number().nullable(), loss: z.number().nullable(),
      draw: z.number().nullable(), points: z.number().nullable(), mapWins: z.number().nullable(),
      mapLosses: z.number().nullable(), roundWins: z.number().nullable(), roundLosses: z.number().nullable(),
      promotion: z.enum(['待定','晋级','淘汰']).nullable(),
    })),
  })),
});
export const stageQuery = z.object({ stage: entityId }).strict();
export const stageMatchesQuery = stageQuery.extend({
  group: entityId.optional(), page: z.coerce.number().int().min(1).max(10000).default(1),
});
const nullableNumber = z.number().nullable();
export const statsColumns = {
  round_num: '回合', acs: 'ACS', adr: 'ADR', kd: 'KD', kda: 'KDA', kills: 'K', deaths: 'D',
  assists: 'A', hs: 'HS%', kast: 'KAST%', max_kills: 'KMAX', fk: 'FK', fd: 'FD',
} as const;
export const awardsSchema = z.object({ source: sourceSchema, rows: z.array(z.object({
  id: entityId, rank: z.string().nullable(), prize: z.string().nullable(), score: nullableNumber,
  participants: z.array(z.object({ id: entityId, name: z.string(), kind: z.enum(['team','player']).nullable() })),
})) });
export const statsSchema = z.object({ source: sourceSchema, rows: z.array(z.object({
  id: entityId, name: z.string(), team: z.string().nullable(), teamId: entityId.nullable(), heroes: z.array(z.string()),
  metrics: z.record(z.enum(Object.keys(statsColumns) as (keyof typeof statsColumns)[]), nullableNumber),
})) });
export const bracketQuery = stageQuery.extend({ group: entityId });
export const bracketSchema = z.object({ source: sourceSchema, nodes: z.array(z.object({
  id: z.string(), label: z.string(), matchId: entityId.nullable(), x: nullableNumber, y: nullableNumber,
})), edges: z.array(z.object({ from: z.string(), to: z.string() })) });
export const stageResponses = { stages: stagesSchema, standings: standingsSchema, matches: scheduleSchema,
  awards: awardsSchema, stats: statsSchema, bracket: bracketSchema };
