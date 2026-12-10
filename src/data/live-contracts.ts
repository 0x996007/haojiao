import { z } from 'zod';
import { sourceSchema } from './contracts';
export const liveDirectoryQuerySchema=z.object({search:z.string().max(100).default(''),page:z.coerce.number().int().min(1).max(10000).default(1),pageSize:z.coerce.number().int().min(1).max(50).default(12)});
export const liveDirectorySchema=z.object({items:z.array(z.object({id:z.string().min(1),name:z.string(),subtitle:z.string(),iconUrl:z.string().nullable().optional()})),total:z.number().int().nonnegative(),page:z.number().int(),pageSize:z.number().int(),hasMore:z.boolean(),source:sourceSchema});

export const tournamentFilters = z.object({
 region: z.enum(['CN','Pacific','EMEA','Americas']).optional(),
 level: z.enum(['S','A','B','C']).optional(),
 year: z.string().regex(/^20[0-9]{2}$/).optional(),
 eventStatus: z.enum(['1','2','3']).optional(),
});
export type TournamentFilters = z.infer<typeof tournamentFilters>;
export const tournamentDirectoryQuery = liveDirectoryQuerySchema.extend(tournamentFilters.shape).strict();

export const teamDirectoryFilters = z.object({
 region: tournamentFilters.shape.region, teamStatus: z.enum(['1','2']).optional(),
});
export const playerDirectoryFilters = z.object({
 careerType: z.enum(['1','2']).optional(), country: z.string().trim().min(1).max(80).optional(),
});
export const teamDirectoryQuery = liveDirectoryQuerySchema.extend(teamDirectoryFilters.shape).strict();
export const playerDirectoryQuery = liveDirectoryQuerySchema.extend(playerDirectoryFilters.shape).strict();
export type LiveDirectoryFilters = TournamentFilters & z.infer<typeof teamDirectoryFilters> & z.infer<typeof playerDirectoryFilters>;
export const playerRegionsSchema = z.array(z.object({ id:z.string(), name:z.string().min(1) }));
