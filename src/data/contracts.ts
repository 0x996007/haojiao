import { z } from 'zod';

export const statusSchema = z.enum(['scheduled', 'live', 'completed', 'postponed', 'cancelled', 'unknown']);
export const teamSchema = z.object({ id: z.string(), name: z.string(), shortName: z.string(), iconUrl: z.string().nullable().optional() });
export const sourceSchema = z.object({
  mode: z.enum(['sample', 'live']), label: z.string(), updatedAt: z.iso.datetime(),
  snapshotId: z.string(),
});
export const matchSchema = z.object({
  id: z.string(), tournamentId: z.string(), tournament: z.string(), stage: z.string(),
  region: z.enum(['CN', 'Pacific', 'Americas', 'EMEA']).nullable(), level: z.enum(['S', 'A', 'B', 'C']).nullable(),
  startsAt: z.iso.datetime(), bestOf: z.union([z.literal(1), z.literal(3), z.literal(5)]).nullable(),
  status: statusSchema, home: teamSchema.nullable(), away: teamSchema.nullable(),
  homeScore: z.number().int().nonnegative().nullable(), awayScore: z.number().int().nonnegative().nullable(),
});
export const metricKeys = ['rating', 'acs', 'kills', 'deaths', 'assists', 'diff', 'kast', 'adr', 'hs', 'fk', 'fd', 'clutch', 'multiKills', 'ace'] as const;
export const metricsSchema = z.object({
  rating: z.number().nullable(), acs: z.number().nullable(), kills: z.number().nullable(),
  deaths: z.number().nullable(), assists: z.number().nullable(), diff: z.number().nullable(),
  kast: z.number().nullable(), adr: z.number().nullable(), hs: z.number().nullable(),
  fk: z.number().nullable(), fd: z.number().nullable(), clutch: z.number().nullable(),
  multiKills: z.number().nullable(), ace: z.number().nullable(),
});
export const playerStatsSchema = z.object({
  playerId: z.string(), name: z.string(), teamId: z.string(), agent: z.string(),
  mapId: z.string().nullable(), side: z.enum(['all', 'attack', 'defense']), metrics: metricsSchema,
});
export const matchMapSchema = z.object({
  id: z.string(), name: z.string(), number: z.number().int(), status: z.enum(['scheduled', 'live', 'completed']),
  homeRounds: z.number().int().nonnegative().nullable(), awayRounds: z.number().int().nonnegative().nullable(),
  rounds: z.array(z.object({ number: z.number().int(), winner: z.enum(['home', 'away']), homeSide: z.enum(['attack', 'defense']) })),
});
export const detailSchema = z.object({
  match: matchSchema,
  maps: z.array(matchMapSchema),
  veto: z.array(z.object({ sequence: z.number().int(), action: z.enum(['BAN', 'PICK', 'DECIDER']), map: z.string(), teamId: z.string().nullable() })),
  stats: z.array(playerStatsSchema),
  preview: z.object({
    note: z.string(),
    meetings: z.array(z.object({ date: z.string(), event: z.string(), homeScore: z.number(), awayScore: z.number() })),
    recentHome: z.array(z.enum(['W', 'L'])), recentAway: z.array(z.enum(['W', 'L'])),
    scopes: z.array(z.object({
      id: z.enum(['season', 'last5', 'last10']), label: z.string(), sampleSize: z.number().int(),
      comparisons: z.array(z.object({ label: z.string(), unit: z.string(), home: z.number().nullable(), away: z.number().nullable() })),
      agents: z.array(z.object({ name: z.string(), homePicks: z.number().int(), awayPicks: z.number().int() })),
      maps: z.array(z.object({ name: z.string(), homeAttack: z.number().nullable(), homeDefense: z.number().nullable(), awayAttack: z.number().nullable(), awayDefense: z.number().nullable() })),
    })),
  }),
  source: sourceSchema,
});
export const dateSchema = z.iso.date();
export const scheduleQuerySchema = z.object({
  sort: z.enum(['earliest', 'latest']).optional(),
  date: dateSchema.optional(), anchorDate: dateSchema.optional(), region: z.enum(['all', 'CN', 'Pacific', 'Americas', 'EMEA']).default('all'),
  level: z.enum(['all', 'S', 'A', 'B', 'C']).default('all'),
  status: z.enum(['all', 'scheduled', 'live', 'completed', 'postponed', 'cancelled']).default('all'),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});
export const scheduleSchema = z.object({
  items: z.array(matchSchema), total: z.number().int(), page: z.number().int(),
  pageSize: z.number().int(), hasMore: z.boolean(), source: sourceSchema,
});
export type Match = z.infer<typeof matchSchema>;
export type MatchDetail = z.infer<typeof detailSchema>;
export type ScheduleQuery = z.infer<typeof scheduleQuerySchema>;
export type Schedule = z.infer<typeof scheduleSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type PlayerStats = z.infer<typeof playerStatsSchema>;
export type Metric = typeof metricKeys[number];
export type Team = z.infer<typeof teamSchema>;
