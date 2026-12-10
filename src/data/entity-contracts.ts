import { z } from 'zod';
import { matchSchema, sourceSchema, teamSchema } from './contracts';

export const entityKindSchema = z.enum(['tournament', 'team', 'player']);
export type EntityKind = z.infer<typeof entityKindSchema>;
export const directoryQuerySchema = z.object({
  search: z.string().max(100).default(''), region: z.enum(['all', 'CN', 'Pacific', 'Americas', 'EMEA']).default('all'),
  level: z.enum(['all', 'S', 'A', 'B', 'C']).default('all'), year: z.union([z.literal('all'), z.string().regex(/^\d{4}$/)]).default('all'),
  status: z.enum(['all', 'upcoming', 'live', 'completed', 'active', 'dissolved', 'retired']).default('all'),
  role: z.enum(['all', 'player', 'coach', 'manager']).default('all'), country: z.enum(['all', '中国', '韩国', '日本']).default('all'),
  page: z.coerce.number().int().min(1).max(10000).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(6),
});
export const entitySummarySchema = z.object({
  id: z.string(), kind: entityKindSchema, name: z.string(), subtitle: z.string(),
  region: z.enum(['CN', 'Pacific', 'Americas', 'EMEA']), status: z.enum(['upcoming', 'live', 'completed', 'active', 'dissolved', 'retired']),
  level: z.enum(['S', 'A', 'B', 'C']).nullable(), year: z.string().nullable(), role: z.enum(['player', 'coach', 'manager']).nullable(),
  country: z.string().nullable(), startDate: z.iso.date().nullable(), endDate: z.iso.date().nullable(), champion: teamSchema.nullable(),
});
export const directorySchema = z.object({ items: z.array(entitySummarySchema), total: z.number().int(), page: z.number().int(), pageSize: z.number().int(), hasMore: z.boolean(), source: sourceSchema });
const metricSchema = z.object({ label: z.string(), value: z.number().nullable(), unit: z.string().default('') });
const honorSchema = z.object({ tournamentId: z.string(), title: z.string(), date: z.iso.date(), placement: z.string() });
export const membershipSchema = z.object({ teamId: z.string(), playerId: z.string(), role: z.enum(['player', 'coach', 'manager']), from: z.iso.datetime(), until: z.iso.datetime().nullable() }).refine(m => !m.until || m.from < m.until, '归属区间必须有正长度');
const playerRefSchema = z.object({ id: z.string(), name: z.string(), role: z.enum(['player', 'coach', 'manager']), position: z.string() });
const mapStatsSchema = z.object({ name: z.string(), played: z.number().int(), wins: z.number().int(), attack: z.number().nullable(), defense: z.number().nullable() });
const base = { summary: entitySummarySchema, description: z.string(), source: sourceSchema, matches: z.array(matchSchema), metrics: z.array(metricSchema), statsScope: z.string() };
export const tournamentSchema = z.object({
  ...base, kind: z.literal('tournament'), organizer: z.string(), location: z.string(), prize: z.string().nullable(), rules: z.string(), maps: z.array(z.string()),
  participants: z.array(teamSchema),
  stages: z.array(z.object({ id: z.string(), name: z.string(), format: z.string(), startsOn: z.iso.date(), endsOn: z.iso.date(), matchIds: z.array(z.string()),
    standings: z.array(z.object({ teamId: z.string(), played: z.number().int(), won: z.number().int(), lost: z.number().int(), points: z.number().int(), outcome: z.string().nullable() })),
    rounds: z.array(z.object({ name: z.string(), pairs: z.array(z.object({ homeId: z.string().nullable(), awayId: z.string().nullable(), homeScore: z.number().nullable(), awayScore: z.number().nullable(), matchId: z.string().nullable() })) })),
  })),
  placements: z.array(z.object({ rank: z.number().int(), teamId: z.string(), prize: z.string().nullable() })),
});
export const teamDetailSchema = z.object({
  ...base, kind: z.literal('team'), shortName: z.string(), foundedOn: z.iso.date(), dissolvedOn: z.iso.date().nullable(),
  roster: z.array(playerRefSchema), memberships: z.array(membershipSchema), people: z.array(playerRefSchema),
  honors: z.array(honorSchema), mapStats: z.array(mapStatsSchema),
});
export const playerDetailSchema = z.object({
  ...base, kind: z.literal('player'), realName: z.string(), position: z.string(), currentTeam: teamSchema.nullable(),
  memberships: z.array(membershipSchema), teams: z.array(teamSchema), honors: z.array(honorSchema),
  agents: z.array(z.object({ name: z.string(), rounds: z.number().int(), acs: z.number().nullable() })),
  settings: z.array(z.object({ label: z.string(), value: z.string() })),
});
export const entityDetailSchema = z.discriminatedUnion('kind', [tournamentSchema, teamDetailSchema, playerDetailSchema]);
export type DirectoryQuery = z.infer<typeof directoryQuerySchema>;
export type Directory = z.infer<typeof directorySchema>;
export type EntitySummary = z.infer<typeof entitySummarySchema>;
export type EntityDetail = z.infer<typeof entityDetailSchema>;
export type Membership = z.infer<typeof membershipSchema>;
