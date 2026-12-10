import { useLiveResume } from './live-poll';
import { livePollAllowed, livePollInterval } from './live-poll-policy';
import { useQuery } from '@tanstack/react-query';
import { DataError, fetchJson } from './errors';
import { dataMode } from './repository';
import { recordedDetailSchema, recordingIndexSchema, type RecordedKind } from './recorded-contracts';

export function createRecordedRepository(baseUrl: string | undefined) {
  return {
    async index(signal?: AbortSignal) { return recordingIndexSchema.parse(await fetchJson(baseUrl, '/v1/recordings', signal)); },
    async detail(kind: RecordedKind, id: string, signal?: AbortSignal, live = false) {
      const detail = recordedDetailSchema.parse(await fetchJson(baseUrl, `${live ? '/v1/live/details' : '/v1/adapted'}/${kind}/${encodeURIComponent(id)}`, signal));
      if (detail.kind !== kind || detail.id !== id || detail.source.mode !== (live ? 'live' : 'recorded')) throw new DataError('mismatch', '详情来源或ID与请求不匹配，请返回重新选择。');
      return detail;
    },
  };
}
const recordedRepository = createRecordedRepository(process.env.EXPO_PUBLIC_BFF_URL);
const requireBff = () => { if (dataMode !== 'bff') throw new DataError('config', '录制详情需要本地 BFF，请按 README 配置 bff 模式后重启 Expo。'); };
export function useRecordingIndex() {
  return useQuery({ queryKey: ['recordings', dataMode], queryFn: ({ signal }) => { requireBff(); return recordedRepository.index(signal); }, staleTime: Infinity, retry: false });
}
export function useRecordedDetail(kind: RecordedKind, id: string, live = false, cardVisible?: boolean, active = true) {
  const track = live && kind === 'match';
  const onScreen = active && (cardVisible ?? true);
  const status = (data: Awaited<ReturnType<typeof recordedRepository.detail>> | undefined) =>
    data?.kind === 'match' ? data.statusCode : undefined;
  const result = useQuery({
    queryKey: ['core-detail', live ? 'live' : 'recorded', dataMode, kind, id],
    queryFn: ({ signal }) => { requireBff(); return recordedRepository.detail(kind, id, signal, live); },
    enabled: q => !track || (cardVisible === undefined ? onScreen : livePollAllowed(onScreen,status(q.state.data),true)),
    staleTime: live ? 60000 : Infinity, retry: false,
    refetchOnWindowFocus: !track,
    refetchIntervalInBackground: false,
    refetchInterval: q => livePollInterval(track && onScreen,status(q.state.data),q.state.status==='error'),
  });
  useLiveResume(track && onScreen,track && livePollAllowed(onScreen,status(result.data)),!!result.data,result.refetch);
  return result;
}
