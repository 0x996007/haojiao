import { z } from 'zod';
import { scheduleSchema, type ScheduleQuery } from '../../src/data/contracts';
import { dateInShanghai, shiftDate } from '../../src/data/domain';
import { liveDirectorySchema, liveDirectoryQuerySchema } from '../../src/data/live-contracts';
import { UpstreamClient, UpstreamError } from './client';
import { indexResponseSchema } from './schedule';
export const GAME_ID = 't2Ud5pOQlscKLbRC';
const zones = { CN: 'IIerS4nJPeymSOTF', Pacific: 'TL7UZzAlb6929rLD', EMEA: 'ERd4p7pOdzO4Mud9', Americas: 'qWVyqwWLimsYfrz1' };
const text = z.string().nullish();
const names = { series_info: z.object({ series_name: text }).nullish(), tournament_group_info: z.object({ name_main: text }).nullish() };
const scheduleInput = indexResponseSchema.extend({ data: z.array(indexResponseSchema.shape.data.element.extend({
 ...names, match_start_time:z.number().int().min(1_000_000_000_000).max(8_640_000_000_000_000), tournament_info: indexResponseSchema.shape.data.element.shape.tournament_info.extend({name_main: text}),
 stage_info: z.object({ stage_name: text }).nullish(), schedule_name: text,
})) });
export function source(receivedAt: string) { return {mode:'live' as const,label:'号角实时接口 · 手动刷新',updatedAt:receivedAt,snapshotId:receivedAt}; }
export function weekRange(day: string) {
 const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
 const start = shiftDate(day,-((weekday+6)%7));
 return {start:Date.parse(`${start}T00:00:00+08:00`),end:Date.parse(`${shiftDate(start,6)}T23:59:59.999+08:00`)};
}
export function adaptSchedule(payload: unknown, q: ScheduleQuery, receivedAt: string) {
 const parsed = scheduleInput.safeParse(payload);
 if (!parsed.success || new Set(parsed.data.data.map(m=>m.unique_id)).size !== parsed.data.data.length) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
 const statuses = {1:'scheduled',2:'live',3:'completed',4:'postponed',5:'cancelled'} as const;
 const score = (v: string) => { if(v==='') return null; if(!/^\d+$/.test(v) || !Number.isSafeInteger(Number(v))) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID'); return Number(v); };
 const items = parsed.data.data.map(m => {
  const camp = (arr: typeof m.versus_info.main_camp) => {
   if (!arr?.length) return null;
   if(arr.length !== 1) throw new UpstreamError('UNSUPPORTED_MULTIPLE_CAMPS');
   return {id:arr[0].participant_id,name:arr[0].name_main,shortName:arr[0].name_short};
  };
  return {id:m.unique_id,tournamentId:m.tournament_info.tournament_id,
   tournament:m.tournament_info.display_name || [m.tournament_info.name_main,m.series_info?.series_name,m.tournament_group_info?.name_main].filter(Boolean).join(' ') || '赛事名称未提供',
   stage:[m.stage_info?.stage_name,m.schedule_name].filter(Boolean).join(' · '),region:null,
   level:['S','A','B','C'].includes(m.level) ? m.level : null,
   startsAt:new Date(m.match_start_time).toISOString(),bestOf:[1,3,5].includes(m.match_num_type) ? m.match_num_type : null,
   status:statuses[m.match_status as keyof typeof statuses] ?? 'unknown',
   home:camp(m.versus_info.main_camp),away:camp(m.versus_info.guest_camp),homeScore:score(m.versus_info.main_score),awayScore:score(m.versus_info.guest_score)};
 }).filter(m => (!q.date || dateInShanghai(m.startsAt)===q.date) && (q.status==='all' || m.status===q.status));
 const start=(q.page-1)*q.pageSize;
 const result=scheduleSchema.safeParse({items:items.slice(start,start+q.pageSize),total:items.length,page:q.page,pageSize:q.pageSize,hasMore:start+q.pageSize<items.length,source:source(receivedAt)});
 if(!result.success) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
 return result.data;
}
export async function loadLiveSchedule(client:UpstreamClient,q:ScheduleQuery,signal?:AbortSignal) {
 const range=weekRange(q.date ?? q.anchorDate ?? dateInShanghai(new Date().toISOString()));
 const result=await client.request('/api/v2/match/list_index','POST',{game_id:GAME_ID,zone_id:q.region==='all'?[]:[zones[q.region]],level:q.level==='all'?[]:[q.level],start_time:range.start,end_time:range.end,platform:'h5'},signal);
 return adaptSchedule(result.payload,q,result.meta.receivedAt);
}
const team = z.object({team_id:z.string().min(1),team_name:z.string(),team_short_name:text,zone_name:text});
const player = z.object({unique_id:z.string().min(1),id_name:z.string(),real_name:text,nationality:text,team_info:z.object({team_name:text}).nullish()});
const tournament=z.object({tournament_id:z.string().min(1),name:text,display_name:text,...names,zone_name:text,level:text});
export function adaptDirectory(kind:'team'|'player'|'tournament',payload:unknown,page:number,pageSize:number,receivedAt:string) {
 const schema=z.object({code:z.literal(200),data:z.object({count:z.number().int().nonnegative(),list:z.array(kind==='team'?team:kind==='player'?player:tournament)})});
 const parsed=schema.safeParse(payload);
 if(!parsed.success) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
 const items=parsed.data.data.list.map(item=> {
  if('team_id' in item) return {id:item.team_id,name:item.team_name,subtitle:[item.team_short_name,item.zone_name].filter(Boolean).join(' · ')};
  if('unique_id' in item) return {id:item.unique_id,name:item.id_name,subtitle:[item.real_name,item.nationality,item.team_info?.team_name].filter(Boolean).join(' · ')};
  return {id:item.tournament_id,name:item.display_name || [item.name,item.series_info?.series_name,item.tournament_group_info?.name_main].filter(Boolean).join(' ') || '赛事名称未提供',subtitle:[item.zone_name,item.level].filter(Boolean).join(' · ')};
 });
 return liveDirectorySchema.parse({items,total:parsed.data.data.count,page,pageSize,hasMore:page*pageSize<parsed.data.data.count,source:source(receivedAt)});
}
export async function loadLiveDirectory(client:UpstreamClient,kind:'team'|'player'|'tournament',q:z.infer<typeof liveDirectoryQuerySchema>,signal?:AbortSignal) {
 const result=await client.request(`/api/v1/${kind}/list`,kind==='player'?'GET':'POST',{game_id:GAME_ID,page:q.page,page_size:q.pageSize,...(q.search?{[`${kind}_name`]:q.search}:{})},signal);
 return adaptDirectory(kind,result.payload,q.page,q.pageSize,result.meta.receivedAt);
}
