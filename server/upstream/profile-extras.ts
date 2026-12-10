import { imageUrl } from '../../src/data/image-url';
import { z } from 'zod';
import { profileResponse, type ProfileKind, type ProfileSection, type ProfileRow } from '../../src/data/profile-extras';
import { scheduleQuerySchema } from '../../src/data/contracts';
import { adaptFullSchedule, GAME_ID, source } from './live-list';
import { UpstreamClient, UpstreamError } from './client';

const id = z.string().min(1);
const text = z.string().nullish();
const numeric = z.number().nullish();
const count = z.union([z.number().int().nonnegative(),z.string().regex(/^\d+$/).transform(Number)]).pipe(z.number().int().nonnegative());
const pageSize = 12;
const validText = (value: string | null | undefined) => value?.trim() || null;
const date = (value: string | null | undefined) => {
  const normalized = value?.replaceAll('/','-').replace(/-(\d)(?=-|$)/g,'-0$1');
  return normalized && z.iso.date().safeParse(normalized).success ? normalized : null;
};
const role = (type: number | null | undefined) => type === 1 ? '选手' : type === 2 ? '管理' : null;
const relation = (type: number | null | undefined) => type === 1 ? '正式' : type === 2 ? '租借' : type === 3 ? '临时替补' : null;
const fields = (record: Record<string,string|number|null|undefined>) => Object.entries(record).map(([label,value])=>({label,value:value??null}));
const hero = z.object({hero_zh:text,hero_en:text});
const heroName = (h: z.infer<typeof hero>) => validText(h.hero_zh) ?? validText(h.hero_en);
const team = z.object({team_id:id,team_name:id}).nullish();
const rosterEntry = z.object({
  unique_id:id, join_date_str:text, leave_date_str:text, is_sub:z.boolean().nullish(), is_inactive:z.boolean().nullish(),
  player_info:z.object({person_id:id,person_name:text,person_icon:text}),
  career_info:z.object({career_id_name:text,career_type:numeric,career_relation:numeric,role:text,position:text}),
});
const history = z.object({
  unique_id:id, start_date:text, end_date:text, id_name:text, team_info:team,
  role:text,position:text,career_type:numeric,career_relation:numeric,
});
const honor = z.object({
  unique_id:id, ranking:text,rank:text,prize:text,team_id:text,person_id:text,team_info:team,
  tournament_info:z.object({tournament_id:id,display_name:text,name_main:text}),
  series_info:z.object({series_name:text}).nullish(),tournament_group_info:z.object({name_main:text}).nullish(),
});
const stats = z.object({round_num:numeric,acs:numeric,adr:numeric,kd:numeric,kda:numeric,kills:numeric,
  deaths:numeric,assists:numeric,hs:numeric,kast:numeric,fk:numeric,fd:numeric});
const heroStat = stats.extend({hero:hero.extend({unique_id:id})});
const mapStats = z.object({
  map_id:id,map_icon:text,map_zh_name:text,map_en_name:text,game_count:numeric,game_win_count:numeric,
  squad:z.array(z.object({count:numeric,win_count:numeric,hero:z.array(hero).nullish()})).nullish(),
});
const settings = [
  ['mouse_setting','鼠标'],['crosshair','准星'],['map_radar','雷达'],['graphic','画面'],['key_board_setting','键位'],
] as const;
const settingGroup = z.record(z.string(),z.union([z.number(),z.string(),z.boolean(),z.null()]));
const settingsInput = z.object({player_id:text}).catchall(z.unknown());
const settingLabels: Record<string,string> = {
 dpi:'DPI',edpi:'eDPI',hz:'回报率 Hz',sensitivity:'灵敏度',scoped_sensitivity:'开镜灵敏度',
 ads_sensitivity:'瞄准灵敏度',windows_sensitivity:'Windows 灵敏度',crosshair_code:'准星代码',
 resolution:'分辨率',aspect_ratio:'宽高比',jump:'跳跃',walk:'行走',crouch:'蹲伏',
};
function parse<T>(schema:z.ZodType<T>,payload:unknown):T {
  const r=z.object({code:z.literal(200),data:schema}).safeParse(payload);
  if(!r.success)throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
  return r.data.data;
}
export function adaptCareer(kind:ProfileKind,payload:unknown):ProfileRow[] {
  if(kind==='player'){
    const rows=parse(z.array(history).nullable(),payload)??[];
    return [...rows].reverse().map(r=>({
      id:r.unique_id,group:'历史归属',title:r.team_info?.team_name??'队伍未提供',description:validText(r.id_name),
      fields:fields({开始日期:date(r.start_date),结束日期:r.end_date==='至今'?'至今':date(r.end_date),
        身份:role(r.career_type),关系:relation(r.career_relation),角色:validText(r.role)??validText(r.position)}),
      links:r.team_info?[{kind:'team',id:r.team_info.team_id,label:r.team_info.team_name}]:[],
    }));
  }
  const rows=parse(z.object({active_rosters:z.array(rosterEntry).nullish(),former_rosters:z.array(rosterEntry).nullish(),
    organization_rosters:z.array(rosterEntry).nullish()}).nullable(),payload);
  return ([
    ['现役阵容',rows?.active_rosters],['历史成员',rows?.former_rosters],['组织人员',rows?.organization_rosters],
  ] as const).flatMap(([group,members])=>(members??[]).map(r=>{
    const name=validText(r.career_info.career_id_name)??validText(r.player_info.person_name)??'姓名未提供';
    return {id:r.unique_id,group,title:name,...(r.player_info.person_icon ? {iconUrl:imageUrl(r.player_info.person_icon)} : {}),description:validText(r.player_info.person_name),
      fields:fields({加入日期:date(r.join_date_str),离队日期:r.leave_date_str==='至今'?'至今':date(r.leave_date_str),
        身份:role(r.career_info.career_type),角色:validText(r.career_info.role)??validText(r.career_info.position),
        替补:r.is_sub==null?null:r.is_sub?'是':'否',不活跃:r.is_inactive==null?null:r.is_inactive?'是':'否'}),
      links:[{kind:'player',id:r.player_info.person_id,label:name}]};
  }));
}
export function adaptHonors(kind:ProfileKind,entity:string,payload:unknown,page:number) {
  const data=parse(z.object({count,list:z.array(honor)}).nullable(),payload);
  const list=data?.list??[];
  if(list.some(r=>kind==='team'?r.team_id&&r.team_id!==entity:r.person_id&&r.person_id!==entity))throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
  const rows:ProfileRow[]=list.map(r=>{
    const name=validText(r.tournament_info.display_name)??([r.tournament_info.name_main,r.series_info?.series_name,
      r.tournament_group_info?.name_main].filter(Boolean).join(' ')||'赛事名称未提供');
    return {id:r.unique_id,group:'荣誉',title:name,description:validText(r.ranking??r.rank),
      fields:fields({当时队伍:r.team_info?.team_name,奖金:r.prize==='-'?null:validText(r.prize)}),
      links:[{kind:'tournament',id:r.tournament_info.tournament_id,label:name},
        ...(r.team_info?[{kind:'team' as const,id:r.team_info.team_id,label:r.team_info.team_name}]:[])]};
  });
  return {rows,hasMore:page*pageSize<(data?.count??0)};
}
function statFields(s:z.infer<typeof stats>) {
  return fields({回合:s.round_num,ACS:s.acs,ADR:s.adr,KD:s.kd,KDA:s.kda,K:s.kills,D:s.deaths,A:s.assists,
    'HS%':s.hs,'KAST%':s.kast,FK:s.fk,FD:s.fd});
}
export function adaptProfileStats(kind:ProfileKind,payload:unknown):ProfileRow[] {
  if(kind==='player'){
    const d=parse(z.object({total:stats.nullish(),hero_list:z.array(heroStat).nullish()}).nullable(),payload);
    const rows:ProfileRow[]=(d?.hero_list??[]).map(r=>({id:r.hero.unique_id,group:'特工统计',
      title:heroName(r.hero)??'特工未提供',description:null,fields:statFields(r),links:[]}));
    if(d?.total)rows.unshift({id:'total',group:'生涯统计',title:'上游总计',description:null,fields:statFields(d.total),links:[]});
    return rows;
  }
  const d=parse(z.object({map_stats:z.array(mapStats).nullish()}).nullable(),payload);
  return [...(d?.map_stats??[])].filter(r=>r.game_count!==0).sort((a,b)=>(b.game_count??-1)-(a.game_count??-1)).map(r=>({
    id:r.map_id,group:'地图与特工阵容',...(r.map_icon ? {iconUrl:imageUrl(r.map_icon)} : {}),title:validText(r.map_zh_name)??validText(r.map_en_name)??'地图未提供',
    description:null,links:[],fields:[...fields({地图场数:r.game_count,地图胜场:r.game_win_count}),
      ...(r.squad??[]).map(s=>({label:(s.hero??[]).map(heroName).filter(Boolean).join(' / ')||'特工组合未提供',
        value:`选用 ${s.count??'—'} · 胜 ${s.win_count??'—'}`}))],
  }));
}
export function adaptSettings(payload:unknown,entity:string):ProfileRow[] {
  const d=parse(settingsInput.nullable(),payload);
  if(!d)return [];
  if(d.player_id&&d.player_id!==entity)throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
  return settings.flatMap(([key,label])=>{
    const group=settingGroup.nullish().safeParse(d[key]);
    if(!group.success)throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
    if(!group.data||!Object.keys(group.data).length)return [];
    if(d.player_id!==entity)throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
    return [{id:key,group:'游戏设置',title:label,description:null,links:[],fields:Object.entries(group.data).map(([field,value])=>({
      label:settingLabels[field]??field,value:typeof value==='boolean'?(value?'是':'否'):value,
    }))}];
  });
}
export function adaptProfileMatches(kind:ProfileKind,payload:unknown,page:number,at:string) {
  const d=parse(z.object({count,list:z.array(z.record(z.string(),z.unknown()))}),payload);
  const list=kind==='team'?d.list:d.list.map(r=>({...r,game_id:GAME_ID,match_num_type:r.box_num,
    versus_info:{main_camp:r.main,guest_camp:r.guest,main_score:r.main_score,guest_score:r.guest_score}}));
  const countReliable=kind==='team'||d.count>=(page-1)*pageSize+list.length;
  const total=countReliable?d.count:(page-1)*pageSize+list.length;
  const q=scheduleQuerySchema.parse({page,pageSize});
  const result=adaptFullSchedule({code:200,data:{count:total,list}},q,at);
  return {matches:result.items,hasMore:countReliable?result.hasMore:list.length===pageSize};
}
export async function loadProfile(client:UpstreamClient,kind:ProfileKind,entity:string,section:ProfileSection,page:number,signal?:AbortSignal) {
  if(section==='settings'&&kind==='team')throw new UpstreamError('INVALID_INPUT',400);
  const owner=kind==='team'?{team_id:entity}:{player_id:entity};
  const paging={page,page_size:pageSize};
  const platform='h5';
  const routes: Record<ProfileSection, readonly [string,'GET'|'POST',Record<string,unknown>]> = {
    career:kind==='team'?['team/roster','GET',{...owner,platform}]:['player/career_info','POST',{...owner,platform,career_relation:[1,2,3]}],
    honors:kind==='team'?['team/reward','GET',{...owner,platform,...paging}]:['player/achievement','GET',{...owner,platform,...paging}],
    matches:kind==='team'?['match/list_visitor','POST',{...owner,game_id:GAME_ID,platform,...paging,match_status:[],sort_by_start_time:2}]:
      ['match/get_valorant_player_match','POST',{...owner,platform,...paging,status:[]}],
    stats:kind==='team'?['team/get_stats','GET',{...owner,full:false}]:['player/get_valorant_hero_data','GET',{...owner,platform,full:false}],
    settings:['player/get_prosettings','GET',owner],
  } as const;
  const [path,method,params]=routes[section];
  const r=await client.request('/api/v1/'+path,method,params,signal);
  const base={id:entity,kind,section,page,source:source(r.meta.receivedAt),rows:[],matches:[],hasMore:false};
  const result=section==='matches'?adaptProfileMatches(kind,r.payload,page,r.meta.receivedAt):
    section==='honors'?adaptHonors(kind,entity,r.payload,page):
    {rows:section==='career'?adaptCareer(kind,r.payload):section==='stats'?adaptProfileStats(kind,r.payload):adaptSettings(r.payload,entity)};
  return profileResponse.parse({...base,...result});
}

export async function loadPlayerRegions(client: UpstreamClient, parent: string | undefined, signal?: AbortSignal) {
  const r = await client.request('/api/v1/national/list','POST',{
    platform:'h5',select_parent_national:true,...(parent?{parent_id:parent}:{}),
  },signal);
  const rows=parse(z.array(z.object({unique_id:z.string(),name:id})).nullable(),r.payload)??[];
  return Array.from(new Map(rows.map(row=>[row.name,{id:row.unique_id,name:row.name}])).values());
}
