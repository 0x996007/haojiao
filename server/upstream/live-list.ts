import { imageUrl } from '../../src/data/image-url';
import { z } from 'zod';
import { scheduleSchema, type ScheduleQuery } from '../../src/data/contracts';
import { dateInShanghai, shiftDate } from '../../src/data/domain';
import { liveDirectorySchema, liveDirectoryQuerySchema, type LiveDirectoryFilters } from '../../src/data/live-contracts';
import { UpstreamClient, UpstreamError } from './client';
import { indexResponseSchema } from './schedule';
export const GAME_ID = 't2Ud5pOQlscKLbRC';
export const zones = { CN: 'IIerS4nJPeymSOTF', Pacific: 'TL7UZzAlb6929rLD', EMEA: 'ERd4p7pOdzO4Mud9', Americas: 'qWVyqwWLimsYfrz1' };
const text = z.string().nullish();
const names = { series_info: z.object({ series_name: text }).nullish(), tournament_group_info: z.object({ name_main: text }).nullish() };
export const scheduleInput = indexResponseSchema.extend({ data: z.array(indexResponseSchema.shape.data.element.extend({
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
   return {id:arr[0].participant_id,name:arr[0].name_main,shortName:arr[0].name_short,...(arr[0].icon ? {iconUrl:imageUrl(arr[0].icon)} : {})};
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
 if (!q.date && !q.anchorDate) return loadFullSchedule(client,q,signal);
 const range=weekRange(q.date ?? q.anchorDate ?? dateInShanghai(new Date().toISOString()));
 const result=await client.request('/api/v2/match/list_index','POST',{game_id:GAME_ID,zone_id:q.region==='all'?[]:[zones[q.region]],level:q.level==='all'?[]:[q.level],start_time:range.start,end_time:range.end,platform:'h5'},signal);
 return adaptSchedule(result.payload,q,result.meta.receivedAt);
}
const team = z.object({team_id:z.string().min(1),team_name:z.string(),icon:text,team_short_name:text,zone_name:text});
const player = z.object({unique_id:z.string().min(1),id_name:z.string(),icon:text,real_name:text,nationality:text,team_info:z.object({team_name:text}).nullish()});
const tournament=z.object({tournament_id:z.string().min(1),name:text,display_name:text,icon:text,...names,zone_name:text,level:text});
export function adaptDirectory(kind:'team'|'player'|'tournament',payload:unknown,page:number,pageSize:number,receivedAt:string) {
 const schema=z.object({code:z.literal(200),data:z.object({count:z.union([z.number().int().nonnegative(),z.string().regex(/^\d+$/).transform(Number)]),list:z.array(kind==='team'?team:kind==='player'?player:tournament)})});
 const parsed=schema.safeParse(payload);
 if(!parsed.success) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
 const items=parsed.data.data.list.map(item=> {
  if('team_id' in item) return {id:item.team_id,name:item.team_name,...(item.icon ? {iconUrl:imageUrl(item.icon)} : {}),subtitle:[item.team_short_name,item.zone_name].filter(Boolean).join(' · ')};
  if('unique_id' in item) return {id:item.unique_id,name:item.id_name,...(item.icon ? {iconUrl:imageUrl(item.icon)} : {}),subtitle:[item.real_name,item.nationality,item.team_info?.team_name].filter(Boolean).join(' · ')};
  return {id:item.tournament_id,...(item.icon ? {iconUrl:imageUrl(item.icon)} : {}),name:item.display_name || [item.name,item.series_info?.series_name,item.tournament_group_info?.name_main].filter(Boolean).join(' ') || '赛事名称未提供',subtitle:[item.zone_name,item.level].filter(Boolean).join(' · ')};
 });
 return liveDirectorySchema.parse({items,total:parsed.data.data.count,page,pageSize,hasMore:page*pageSize<parsed.data.data.count,source:source(receivedAt)});
}
export async function loadLiveDirectory(client:UpstreamClient,kind:'team'|'player'|'tournament',q:z.infer<typeof liveDirectoryQuerySchema> & LiveDirectoryFilters,signal?:AbortSignal) {
 if (kind === 'player' && q.country) {
  const r = await client.request('/api/v1/player/list_by_national','POST',{
   game_id:GAME_ID,national_names:[q.country],player_name:q.search,
  },signal);
  const parsed = z.object({code:z.literal(200),data:z.array(z.object({
   national_name:z.string(),players:z.array(z.unknown()).nullish(),managers:z.array(z.unknown()).nullish(),
  })).nullable()}).safeParse(r.payload);
  if(!parsed.success) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
  const search=q.search.toLowerCase();
  const lists=(parsed.data.data??[]).filter(g=>g.national_name===q.country);
  const items=lists.flatMap(g=>[
    ...(q.careerType==='2'?[]:g.players??[]), ...(q.careerType==='1'?[]:g.managers??[]),
  ]).filter(item=>{
    if(!search)return true;
    const row=z.object({id_name:text,real_name:text,real_name_en:text}).safeParse(item);
    return row.success&&Object.values(row.data).some(name=>name?.toLowerCase().includes(search));
  });
  const start=(q.page-1)*q.pageSize;
  return adaptDirectory(kind,{code:200,data:{count:items.length,list:items.slice(start,start+q.pageSize)}},q.page,q.pageSize,r.meta.receivedAt);
 }
 const filters = kind === 'tournament' ? {
  zone_ids: q.region ? [zones[q.region]] : [], levels: q.level ? [q.level] : [],
  year: q.year ? [q.year] : [], tournament_status: q.eventStatus ? [Number(q.eventStatus)] : [],
  platform: 'h5', start_time_sort: 'desc',
 } : kind === 'team' ? {
  ...(q.region ? {zone_ids:[zones[q.region]]} : {}),
  ...(q.teamStatus ? {operate_status:Number(q.teamStatus)} : {}), platform:'h5',
 } : {...(q.careerType ? {career_type:Number(q.careerType)} : {}), platform:'h5'};
 const result=await client.request(`/api/v1/${kind}/list`,kind==='player'?'GET':'POST',{game_id:GAME_ID,page:q.page,page_size:q.pageSize,...filters,...(q.search?{[`${kind}_name`]:q.search}:{})},signal);
 return adaptDirectory(kind,result.payload,q.page,q.pageSize,result.meta.receivedAt);
}

// Public mobile schedule hook: list_visitor, match_status array, sort 1 ascending / 2 descending.
export async function loadFullSchedule(client:UpstreamClient,q:ScheduleQuery,signal?:AbortSignal) {
 const statuses={scheduled:1,live:2,completed:3,postponed:4,cancelled:5};
 const result=await client.request('/api/v1/match/list_visitor','POST',{
  game_id:GAME_ID,page:q.page,page_size:q.pageSize,zone_id:q.region==='all'?[]:[zones[q.region]],
  level:q.level==='all'?[]:[q.level],match_status:q.status==='all'?[]:[statuses[q.status]],
  sort_by_start_time:q.sort==='earliest'?1:2,platform:'h5',
 },signal);
 return adaptFullSchedule(result.payload,q,result.meta.receivedAt);
}
export function adaptFullSchedule(payload:unknown,q:ScheduleQuery,at:string) {
 const parsed=z.object({code:z.literal(200),data:z.object({count:z.number().int().nonnegative(),list:z.array(scheduleInput.shape.data.element)})}).safeParse(payload);
 if(!parsed.success || parsed.data.data.list.length>q.pageSize) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
 const {count,list}=parsed.data.data;
 // Reuse field conversion only: never filter or slice an upstream page a second time.
 const converted=adaptSchedule({code:200,data:list},{...q,date:undefined,status:'all',page:1,pageSize:50},at);
 return scheduleSchema.parse({...converted,total:count,page:q.page,pageSize:q.pageSize,hasMore:q.page*q.pageSize<count});
}
