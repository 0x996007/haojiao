import { z } from 'zod';

export const recordedKindSchema = z.enum(['team', 'player', 'tournament', 'match']);
export type RecordedKind = z.infer<typeof recordedKindSchema>;
export const recordedSourceSchema = z.object({
  mode: z.literal('recorded'), label: z.string(), snapshotId: z.string(), capturedOn: z.iso.date(), endpoint: z.string(),
});
export const liveSourceSchema = z.object({ mode: z.literal('live'), label: z.string(), snapshotId: z.string(), receivedAt: z.iso.datetime(), endpoint: z.string() });
export const coreSourceSchema = z.discriminatedUnion('mode', [recordedSourceSchema, liveSourceSchema]);
export const recordedRefSchema = z.object({ kind: recordedKindSchema, id: z.string().min(1), name: z.string().min(1), available: z.boolean(), iconUrl: z.string().nullable().optional() });
const text = z.string().nullable();
const base = {
  id: z.string().min(1), name: z.string().min(1), description: text, iconPath: text, iconUrl: text.optional(),
  source: coreSourceSchema, missing: z.array(z.string()),
};
export const recordedTeamSchema = z.object({ ...base, kind: z.literal('team'), shortName: text, regionLabel: text, city: text,
  foundedOn: z.iso.date().nullable(), dissolvedOn: z.iso.date().nullable(), statusCode: z.number().int().nullable(),
});
export const recordedPlayerSchema = z.object({ ...base, kind: z.literal('player'), realName: text, country: text, position: text,
  retired: z.boolean().nullable(), inactive: z.boolean().nullable(), currentTeam: recordedRefSchema.nullable(),
});
export const recordedTournamentSchema = z.object({ ...base, kind: z.literal('tournament'), edition: text, regionLabel: text,
  organizer: text, location: text, prize: text, rules: text, levelLabel: text,
  champion: recordedRefSchema.nullable().optional(), statsAvailable: z.boolean().nullable().optional(),
  startDate: z.iso.date().nullable(), endDate: z.iso.date().nullable(), timeAccuracyCode: z.number().int().nullable(), statusCode: z.number().int().nullable(),
  maps: z.array(z.object({ id: z.string().min(1), name: z.string().min(1), iconPath: text, iconUrl: text.optional() })),
  participants: z.array(z.object({ team: recordedRefSchema, players: z.array(z.object({ person: recordedRefSchema, careerId: z.string().min(1), position: text, rosterRole: z.enum(['starter', 'substitute', 'coach']) })) })),
});
export const recordedMatchSchema = z.object({ ...base, kind: z.literal('match'), tournament: recordedRefSchema,
  stageName: text, roundName: text, startsAt: z.iso.datetime().nullable(), statusCode: z.number().int().nullable(), formatCode: z.number().int().nullable(),
  home: z.array(recordedRefSchema), away: z.array(recordedRefSchema), homeScore: z.number().int().nonnegative().nullable(), awayScore: z.number().int().nonnegative().nullable(),
  bpAvailable: z.boolean().nullable(), veto: z.array(z.object({ sequence: z.number().int().positive(), action: z.enum(['BAN', 'PICK', 'REMAIN']),
    mapId: z.string().min(1), mapName: z.string().min(1), gameId: text, operatorTeamId: text,
  })),
});
export const recordedDetailSchema = z.discriminatedUnion('kind', [recordedTeamSchema, recordedPlayerSchema, recordedTournamentSchema, recordedMatchSchema]);
export const recordingIndexSchema = z.object({ items: z.array(recordedRefSchema), source: recordedSourceSchema });
export type RecordedDetail = z.infer<typeof recordedDetailSchema>;
export type RecordedRef = z.infer<typeof recordedRefSchema>;
