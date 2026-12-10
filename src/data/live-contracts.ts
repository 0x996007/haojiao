import { z } from 'zod';
import { sourceSchema } from './contracts';
export const liveDirectoryQuerySchema=z.object({search:z.string().max(100).default(''),page:z.coerce.number().int().min(1).max(10000).default(1),pageSize:z.coerce.number().int().min(1).max(50).default(12)});
export const liveDirectorySchema=z.object({items:z.array(z.object({id:z.string().min(1),name:z.string(),subtitle:z.string()})),total:z.number().int().nonnegative(),page:z.number().int(),pageSize:z.number().int(),hasMore:z.boolean(),source:sourceSchema});
