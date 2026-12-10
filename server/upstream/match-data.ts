import { imageUrl } from '../../src/data/image-url';
import { z } from 'zod';
import { matchDataSchema, type MatchData } from '../../src/data/match-data';
import { UpstreamClient, UpstreamError } from './client';
import { source } from './live-list';
const number=z.number().finite().nullish();
const count=z.number().int().nonnegative().nullish();
const metricFields={rating:number,acs:number,kast:number,adr:number,hs:number,fk:count,fd:count,kills:count,deaths:count,assists:count};
const multi=z.union([z.number().int().nonnegative(),z.object({available:z.boolean(),two:count,three:count,four:count,five:count})]).nullish();
const clutch=z.union([z.number().int().nonnegative(),z.object({available:z.boolean(),one_v_one:count,one_v_two:count,one_v_three:count,one_v_four:count,one_v_five:count})]).nullish();
const hero=z.object({hero_zh:z.string().nullish(),hero_en:z.string().nullish()});
const player=z.object({...metricFields,is_main:z.boolean(),match_id:z.string().optional(),valorant_round_id:z.string().optional(),
 player_info:z.object({person_id:z.string().min(1),id_name:z.string().nullish(),real_name:z.string().nullish()}),career_info:z.object({id_name:z.string().nullish()}).nullish(),
 hero:z.union([hero,z.array(hero)]).nullish(),multi_kills:multi,clutches:clutch,clutch:count,ace:count,plus_minus:number,
 side_stats:z.object({available:z.boolean(),list:z.array(z.object({...metricFields,side:z.number().int()})).nullish()}).nullish(),
});
const team=z.object({team_id:z.string(),team_name:z.string()}).nullish();
const map=z.object({unique_id:z.string().min(1),match_id:z.string().min(1),box_number:z.number().int().positive(),is_end:z.boolean().nullish(),is_drop:z.boolean().optional(),
 map:z.object({map_id:z.string().min(1),name_zh:z.string().nullish(),name_en:z.string().nullish(),icon:z.string().nullish()}).nullish(),main_team:team,guest_team:team,
 main_score:z.object({total:count}).nullish(),guest_score:z.object({total:count}).nullish(),
 round_detail:z.array(z.object({win_team:z.number().int().nullish(),win_camp:z.number().int().nullish(),mode:z.number().int().nullish()}).nullable()).nullish(),
 player_info:z.array(player).nullish(),
});
export const matchDataInput=z.object({code:z.literal(200),data:z.object({all:z.array(player).nullish(),list:z.array(map).nullish()})});
const sum=(values:(number|null|undefined)[])=>values.every(v=>v!=null)?values.reduce<number>((a,v)=>a+v!,0):null;
function metrics(p:Partial<z.infer<typeof player>>) {
 const mk=p.multi_kills,cl=p.clutches;
 return {rating:p.rating??null,acs:p.acs??null,kast:p.kast??null,adr:p.adr??null,hs:p.hs??null,fk:p.fk??null,fd:p.fd??null,
  kills:p.kills??null,deaths:p.deaths??null,assists:p.assists??null,diff:p.plus_minus??(p.kills!=null&&p.deaths!=null?p.kills-p.deaths:null),
  multiKills:typeof mk==='number'?mk:mk?.available?sum([mk.two,mk.three,mk.four,mk.five]):null,
  ace:p.ace??(typeof mk==='object'&&mk?.available?mk.five??null:null),
  clutch:p.clutch??(typeof cl==='number'?cl:cl?.available?sum([cl.one_v_one,cl.one_v_two,cl.one_v_three,cl.one_v_four,cl.one_v_five]):null),
 };
}
export function adaptMatchData(payload:unknown,id:string,at:string):MatchData {
 const parsed=matchDataInput.safeParse(payload);
 if(!parsed.success)throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
 const raw=parsed.data.data, maps=raw.list??[];
 const invalid=()=>{throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');};
 if(new Set(maps.map(m=>m.unique_id)).size!==maps.length||new Set(maps.map(m=>m.box_number)).size!==maps.length||maps.some(m=>m.match_id!==id))invalid();
 const stats:MatchData['stats']=[];
 const addPlayers=(players:z.infer<typeof player>[],mapId:string|null)=>{
  if(new Set(players.map(p=>p.player_info.person_id)).size!==players.length)invalid();
  for(const p of players){
   if((p.match_id&&p.match_id!==id)||(mapId&&p.valorant_round_id&&p.valorant_round_id!==mapId))invalid();
   const heroes=Array.isArray(p.hero)?p.hero:p.hero?[p.hero]:[];
   const base={playerId:p.player_info.person_id,name:p.career_info?.id_name||p.player_info.id_name||p.player_info.real_name||'姓名未提供',camp:p.is_main?'home' as const:'away' as const,mapId,
    agent:heroes.map(h=>h.hero_zh||h.hero_en).filter(Boolean).join(' / ')||'特工未提供'};
   stats.push({...base,side:'all',metrics:metrics(p)});
   const sides=p.side_stats?.available?p.side_stats.list??[]:[];
   if(new Set(sides.map(s=>s.side)).size!==sides.length)invalid();
   for(const side of sides)if(side.side===1||side.side===2)stats.push({...base,side:side.side===1?'attack':'defense',metrics:metrics(side)});
  }
 };
 // Whole-match aggregates are authoritative: never average map ratios or infer roster membership.
 addPlayers(raw.all??[],null);
 for(const m of maps)if(!m.is_drop)addPlayers(m.player_info??[],m.unique_id);
 const output=matchDataSchema.safeParse({matchId:id,source:source(at),stats,maps:maps.sort((a,b)=>a.box_number-b.box_number).map(m=>({
  id:m.unique_id,mapId:m.map?.map_id??null,...(m.map?.icon ? {iconUrl:imageUrl(m.map.icon)} : {}),name:m.map?.name_zh||m.map?.name_en||'地图未提供',number:m.box_number,ended:m.is_end??null,dropped:m.is_drop??false,
  homeName:m.main_team?.team_name??null,awayName:m.guest_team?.team_name??null,
  homeRounds:m.main_score?.total??null,awayRounds:m.guest_score?.total??null,
  rounds:(m.is_drop?[]:m.round_detail??[]).map((r,i)=>({number:i+1,winner:r?.win_team===1?'home':r?.win_team===2?'away':null,
   // win_camp uses 2=attack / 1=defense; side_stats uses the opposite numeric mapping.
   winningSide:r?.win_camp===2?'attack':r?.win_camp===1?'defense':null,
   reason:({1:'time',2:'spike',3:'elimination',4:'defuse'} as const)[r?.mode as 1]??null,
  })),
 }))});
 if(!output.success)throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
 return output.data;
}
export async function loadMatchData(client:UpstreamClient,id:string,signal?:AbortSignal) {
 if(!/^[A-Za-z0-9_-]{1,100}$/.test(id))throw new UpstreamError('INVALID_ID',400);
 const r=await client.request('/api/v1/match/get_valorant_round','GET',{match_id:id,platform:'h5'},signal);
 return adaptMatchData(r.payload,id,r.meta.receivedAt);
}
