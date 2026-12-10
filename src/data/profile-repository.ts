import { useQuery } from '@tanstack/react-query';
import { DataError, fetchJson } from './errors';
import { profileResponse, type ProfileKind, type ProfileSection } from './profile-extras';

export function createProfileRepository(base: string | undefined) {
  return async (kind: ProfileKind, id: string, section: ProfileSection, page: number, signal?: AbortSignal) => {
    const data = profileResponse.parse(await fetchJson(base,`/v1/live/profile/${kind}/${encodeURIComponent(id)}/${section}?page=${page}`,signal));
    if(data.id!==id||data.kind!==kind||data.section!==section||data.page!==page||data.source.mode!=='live'){
      throw new DataError('mismatch','档案响应与请求不匹配。');
    }
    return data;
  };
}
const load = createProfileRepository(process.env.EXPO_PUBLIC_BFF_URL);
export function useProfile(kind: ProfileKind,id: string,section: ProfileSection,page: number,enabled: boolean) {
  return useQuery({queryKey:['live-profile',kind,id,section,page],queryFn:({signal})=>load(kind,id,section,page,signal),
    enabled,retry:false,staleTime:60_000});
}
