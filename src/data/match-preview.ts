import { z } from 'zod';
export const previewRange = z.enum(['season', 'recent_5', 'recent_10']);
export const previewSection = z.enum(['fight', 'recent', 'players', 'maps']);
export const previewQuery = z.object({ section: previewSection, range: previewRange }).strict().refine(
  q => (q.section !== 'fight' && q.section !== 'recent') || q.range === 'recent_10',
);
export type PreviewQuery = z.infer<typeof previewQuery>;
export const previewMetrics = ['Clutch', 'ACS', 'ADR', 'HS%', 'FK/R', 'A/R', 'D/R', 'K/R'] as const;
const value = z.number().nullable();
const match = z.object({
  id: z.string(), date: z.iso.datetime(), event: z.string(), home: z.string(), away: z.string(),
  homeScore: value, awayScore: value, homeIds: z.array(z.string()), awayIds: z.array(z.string()), viewable: z.boolean(),
});
const player = z.object({
  id: z.string(), name: z.string(), main: z.boolean(), rounds: value,
  metrics: z.record(z.enum(previewMetrics), value),
  heroes: z.array(z.object({ id: z.string(), name: z.string(), picks: value })),
});
const ratio = z.object({ wins: value, total: value });
const mapSide = z.object({ map: ratio, attack: ratio, defense: ratio, pistol: ratio, pick: value, ban: value });
export const previewData = z.discriminatedUnion('section', [
  z.object({ section: z.literal('fight'), matches: z.array(match) }),
  z.object({ section: z.literal('recent'), home: z.array(match), away: z.array(match) }),
  z.object({ section: z.literal('players'), players: z.array(player) }),
  z.object({ section: z.literal('maps'), maps: z.array(z.object({ id: z.string(), name: z.string(), home: mapSide, away: mapSide })) }),
]);
export const previewResponse = z.object({ matchId: z.string(), range: previewRange, receivedAt: z.iso.datetime(), data: previewData });
export type PreviewMatch = z.infer<typeof match>;

export function recentResult(row: PreviewMatch, teamIds: string[]) {
  const home = row.homeIds.some(id => teamIds.includes(id));
  const away = row.awayIds.some(id => teamIds.includes(id));
  if (home === away || row.homeScore == null || row.awayScore == null || row.homeScore === row.awayScore) return null;
  return (row.homeScore > row.awayScore) === home ? '胜' : '负';
}
