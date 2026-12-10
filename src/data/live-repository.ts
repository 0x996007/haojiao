import { useQuery } from '@tanstack/react-query';
import { fetchJson } from './errors';
import type { EntityKind } from './entity-contracts';
import { liveDirectorySchema } from './live-contracts';
export function createLiveDirectoryRepository(baseUrl: string | undefined) {
 return { async directory(kind:EntityKind,search:string,page:number,signal?:AbortSignal) {
  return liveDirectorySchema.parse(await fetchJson(baseUrl,`/v1/live/catalog/${kind}?${new URLSearchParams({search,page:String(page),pageSize:'12'})}`,signal));
 }};
}
const repository=createLiveDirectoryRepository(process.env.EXPO_PUBLIC_BFF_URL);
export function useLiveDirectory(kind:EntityKind,search:string,page:number) {
 return useQuery({queryKey:['live-catalog',kind,search,page,12],queryFn:({signal})=>repository.directory(kind,search,page,signal),staleTime:60_000,retry:false});
}
