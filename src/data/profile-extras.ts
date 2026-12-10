import { z } from 'zod';
import { scheduleSchema, sourceSchema } from './contracts';

export const profileKind = z.enum(['team','player']);
export const profileSection = z.enum(['career','honors','matches','stats','settings']);
export type ProfileKind = z.infer<typeof profileKind>;
export type ProfileSection = z.infer<typeof profileSection>;
export const profilePage = z.object({page:z.coerce.number().int().min(1).max(10000).default(1)}).strict();
export const profileLink = z.object({kind:z.enum(['team','player','tournament']),id:z.string().min(1),label:z.string()});
const row = z.object({
  id:z.string().min(1), group:z.string(), title:z.string(), iconUrl:z.string().nullable().optional(), description:z.string().nullable(),
  fields:z.array(z.object({label:z.string(),value:z.union([z.number(),z.string()]).nullable()})),
  links:z.array(profileLink),
});
export const profileResponse = z.object({
  id:z.string(), kind:profileKind, section:profileSection, source:sourceSchema,
  rows:z.array(row), matches:scheduleSchema.shape.items, page:z.number().int().positive(), hasMore:z.boolean(),
});
export type ProfileResponse = z.infer<typeof profileResponse>;
export type ProfileRow = z.infer<typeof row>;
