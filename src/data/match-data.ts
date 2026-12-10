import { z } from 'zod';
import { playerStatsSchema, sourceSchema } from './contracts';
export const livePlayerSchema=playerStatsSchema.omit({teamId:true}).extend({camp:z.enum(['home','away'])});
export const matchDataSchema=z.object({
 matchId:z.string().min(1),source:sourceSchema,
 maps:z.array(z.object({id:z.string().min(1),mapId:z.string().nullable(),iconUrl:z.string().nullable().optional(),name:z.string(),number:z.number().int().positive(),ended:z.boolean().nullable(),dropped:z.boolean(),
  homeName:z.string().nullable(),awayName:z.string().nullable(),homeRounds:z.number().int().nonnegative().nullable(),awayRounds:z.number().int().nonnegative().nullable(),
  rounds:z.array(z.object({number:z.number().int().positive(),winner:z.enum(['home','away']).nullable(),winningSide:z.enum(['attack','defense']).nullable(),reason:z.enum(['time','spike','elimination','defuse']).nullable()})),
 })),stats:z.array(livePlayerSchema),
});
export type MatchData=z.infer<typeof matchDataSchema>;
export const matchDataKey=(id:string)=>['live-match-data',id] as const;
