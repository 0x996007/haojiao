import { useQuery } from '@tanstack/react-query';
import { DataError, fetchJson } from './errors';
import { previewResponse, type PreviewQuery } from './match-preview';
export function createPreviewRepository(baseUrl: string | undefined) {
  return async (id: string, q: PreviewQuery, signal?: AbortSignal) => {
    const params = new URLSearchParams(q);
    const response = previewResponse.parse(await fetchJson(baseUrl, `/v1/live/match-preview/${encodeURIComponent(id)}?${params}`, signal));
    if (response.matchId !== id || response.range !== q.range || response.data.section !== q.section) {
      throw new DataError('mismatch', '前瞻响应与所选比赛或范围不匹配。');
    }
    return response.data;
  };
}
const load = createPreviewRepository(process.env.EXPO_PUBLIC_BFF_URL);
export function usePreview(id: string, q: PreviewQuery) {
  return useQuery({ queryKey: ['live-match-preview', id, q.section, q.range], queryFn: ({signal}) => load(id, q, signal), retry: false, staleTime: 60_000 });
}
