import { useLiveResume } from './live-poll';
import { livePollInterval } from './live-poll-policy';
import {useQuery} from '@tanstack/react-query';
import {fetchJson,DataError} from './errors';
import {matchDataSchema,matchDataKey} from './match-data';
export function createMatchDataRepository(baseUrl:string|undefined) {
 return {async detail(id:string,signal?:AbortSignal){
  const d=matchDataSchema.parse(await fetchJson(baseUrl,`/v1/live/match-data/${encodeURIComponent(id)}`,signal));
  if(d.matchId!==id||d.source.mode!=='live')throw new DataError('mismatch','比赛数据ID或来源不匹配。');
  return d;
 }};
}
const repository=createMatchDataRepository(process.env.EXPO_PUBLIC_BFF_URL);
export function useMatchData(id:string, status: number | null, active: boolean){
 const query=useQuery({queryKey:matchDataKey(id),queryFn:({signal})=>repository.detail(id,signal),
  enabled:active,staleTime:60_000,retry:false,refetchOnWindowFocus:false,refetchIntervalInBackground:false,
  refetchInterval:q=>livePollInterval(active,status,q.state.status==='error')});
 useLiveResume(active,active&&status===2,!!query.data,query.refetch);
 return query;
}
