import { calendarSchema, hotTournamentsSchema, type CalendarQuery } from './calendar';
import { useQuery } from '@tanstack/react-query';
import { fetchJson } from './errors';
import type { EntityKind } from './entity-contracts';
import { liveDirectorySchema, playerRegionsSchema, tournamentFilters, teamDirectoryFilters, playerDirectoryFilters, type LiveDirectoryFilters } from './live-contracts';
export function createLiveDirectoryRepository(baseUrl: string | undefined) {
 return { async directory(kind:EntityKind,search:string,page:number,signal?:AbortSignal,filters: LiveDirectoryFilters = {}) {
  const params = new URLSearchParams({search,page:String(page),pageSize:'12'});
  const filterSchema=kind==='tournament'?tournamentFilters:kind==='team'?teamDirectoryFilters:playerDirectoryFilters;
  for(const [key,value] of Object.entries(filterSchema.parse(filters))) if(value) params.set(key,value);
  return liveDirectorySchema.parse(await fetchJson(baseUrl,`/v1/live/catalog/${kind}?${params}`,signal));
 }};
}
const repository=createLiveDirectoryRepository(process.env.EXPO_PUBLIC_BFF_URL);
export function useLiveDirectory(kind:EntityKind,search:string,page:number,filters: LiveDirectoryFilters = {}) {
 return useQuery({queryKey:['live-catalog',kind,search,page,12,filters],queryFn:({signal})=>repository.directory(kind,search,page,signal,filters),staleTime:60_000,retry:false});
}

export function createScheduleExtrasRepository(baseUrl:string|undefined) {
 return {
  async calendar(q:CalendarQuery,signal?:AbortSignal) {return calendarSchema.parse(await fetchJson(baseUrl,`/v1/live/calendar?${new URLSearchParams(q)}`,signal));},
  async hot(signal?:AbortSignal) {return hotTournamentsSchema.parse(await fetchJson(baseUrl,'/v1/live/hot-tournaments',signal));},
 };
}
const extras=createScheduleExtrasRepository(process.env.EXPO_PUBLIC_BFF_URL);
export const calendarKey=(q:CalendarQuery)=>['live-calendar',q] as const;
export function useCalendar(q:CalendarQuery,enabled:boolean) {
 return useQuery({queryKey:calendarKey(q),queryFn:({signal})=>extras.calendar(q,signal),enabled,staleTime:60_000,retry:false});
}
export function useHotTournaments(enabled:boolean) {
 return useQuery({queryKey:['live-hot-tournaments'],queryFn:({signal})=>extras.hot(signal),enabled,staleTime:60_000,retry:false});
}

export function usePlayerRegions(parent: string | undefined, enabled: boolean) {
 return useQuery({
  queryKey:['live-player-regions',parent],
  queryFn:async ({signal})=>playerRegionsSchema.parse(await fetchJson(process.env.EXPO_PUBLIC_BFF_URL,
   `/v1/live/player-regions?${new URLSearchParams(parent?{parent}:{})}`,signal)),
  enabled,staleTime:60_000,retry:false,
 });
}
