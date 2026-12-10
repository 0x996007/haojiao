import { z } from 'zod';
// Evidence-only projection of the two verified public responses. Not the full app schedule DTO.
const camp = z.object({ participant_id: z.string(), name_main: z.string(), name_short: z.string(), icon: z.string().nullish() });
export const indexResponseSchema = z.object({ code: z.literal(200), data: z.array(z.object({
  unique_id: z.string().min(1), game_id: z.string().min(1), match_start_time: z.number().int(), match_status: z.number().int(), match_num_type: z.number().int(),
  tournament_info: z.object({ tournament_id: z.string(), display_name: z.string() }),
  level: z.string(), is_can_view: z.boolean(),
  versus_info: z.object({ main_camp: z.array(camp).nullable(), guest_camp: z.array(camp).nullable(), main_score: z.string(), guest_score: z.string() }),
})) });
export const calendarResponseSchema = z.object({ code: z.literal(200), data: z.array(z.object({
  date: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), calendar_info: z.array(z.object({ day: z.number().int().min(1).max(31), count: z.number().int().nonnegative() })),
}).refine(month => month.calendar_info.every(day => z.iso.date().safeParse(`${month.date}-${String(day.day).padStart(2, '0')}`).success), 'Invalid calendar date')) });
