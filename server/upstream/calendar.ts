import { imageUrl } from '../../src/data/image-url';
import { z } from 'zod';
import { calendarSchema, hotTournamentsSchema, monthDays, shiftMonth, type CalendarQuery } from '../../src/data/calendar';
import { calendarResponseSchema } from './schedule';
import { GAME_ID, source, zones } from './live-list';
import { UpstreamClient, UpstreamError } from './client';
export function calendarRequest(q:CalendarQuery) {
 const date=[shiftMonth(q.month,-1),q.month,shiftMonth(q.month,1)];
 const filtered=q.region!=='all'||q.level!=='all';
 return {game_id:GAME_ID,date,platform:'h5',...(q.region!=='all'?{zone_ids:[zones[q.region]]}:{}),...(q.level!=='all'?{levels:[q.level]}:{}),
  ...(filtered?{start_time:Date.parse(`${date[0]}-01T00:00:00+08:00`),end_time:Date.parse(`${shiftMonth(date[2],1)}-01T00:00:00+08:00`)-1}:{})};
}
export function adaptCalendar(payload:unknown,q:CalendarQuery,at:string) {
 const parsed=calendarResponseSchema.safeParse(payload);
 if(!parsed.success) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
 const months=parsed.data.data;
 if(new Set(months.map(m=>m.date)).size!==months.length || months.some(m=>new Set(m.calendar_info.map(d=>d.day)).size!==m.calendar_info.length)) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
 const counts=new Map(months.find(m=>m.date===q.month)?.calendar_info.map(d=>[d.day,d.count]));
 return calendarSchema.parse({month:q.month,days:monthDays(q.month).map(date=>({date,count:counts.get(Number(date.slice(-2)))??null})),source:source(at)});
}
export async function loadCalendar(client:UpstreamClient,q:CalendarQuery,signal?:AbortSignal) {
 const r=await client.request('/api/v1/match/match_calendar','POST',calendarRequest(q),signal);
 return adaptCalendar(r.payload,q,r.meta.receivedAt);
}
const text=z.string().nullish();
export function adaptHotTournaments(payload:unknown,at:string) {
 const parsed=z.object({code:z.literal(200),data:z.array(z.object({unique_id:z.string().min(1),icon:text,display_name:text,name_main:text,supple_text:text,
 series_info:z.object({series_name:text}).nullish(),tournament_group_info:z.object({name_main:text}).nullish(),start_date:z.iso.date().nullish(),end_date:z.iso.date().nullish()}))}).safeParse(payload);
 if(!parsed.success || new Set(parsed.data.data.map(i=>i.unique_id)).size!==parsed.data.data.length) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
 return hotTournamentsSchema.parse({items:parsed.data.data.map(i=>({id:i.unique_id,...(i.icon ? {iconUrl:imageUrl(i.icon)} : {}),name:i.display_name||[i.name_main,i.series_info?.series_name,i.tournament_group_info?.name_main,i.supple_text?.trim()].filter(Boolean).join(' ')||'赛事名称未提供',startDate:i.start_date??null,endDate:i.end_date??null})),source:source(at)});
}
export async function loadHotTournaments(client:UpstreamClient,signal?:AbortSignal) {
 const r=await client.request('/api/v1/hot/tournament_recommend','GET',{game_id:GAME_ID},signal);
 return adaptHotTournaments(r.payload,r.meta.receivedAt);
}
