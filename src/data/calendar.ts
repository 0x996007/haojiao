import { z } from 'zod';
import { scheduleQuerySchema, sourceSchema, dateSchema } from './contracts';
export const monthSchema=z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const calendarQuerySchema=z.object({month:monthSchema,region:scheduleQuerySchema.shape.region,level:scheduleQuerySchema.shape.level});
export type CalendarQuery=z.infer<typeof calendarQuerySchema>;
export const calendarSchema=z.object({month:monthSchema,days:z.array(z.object({date:dateSchema,count:z.number().int().nonnegative().nullable()})),source:sourceSchema});
export const hotTournamentsSchema=z.object({items:z.array(z.object({id:z.string().min(1),name:z.string(),iconUrl:z.string().nullable().optional(),startDate:dateSchema.nullable(),endDate:dateSchema.nullable()})),source:sourceSchema});
export function shiftMonth(month:string,delta:number) {
 const d=new Date(`${month}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth()+delta);return d.toISOString().slice(0,7);
}
export function monthDays(month:string) {
 const end=new Date(`${shiftMonth(month,1)}-01T00:00:00Z`);end.setUTCDate(0);
 return Array.from({length:end.getUTCDate()},(_,i)=>`${month}-${String(i+1).padStart(2,'0')}`);
}
