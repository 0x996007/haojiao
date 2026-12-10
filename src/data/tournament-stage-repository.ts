import { useQuery } from '@tanstack/react-query';
import { fetchJson } from './errors';
import { stageResponses } from './tournament-stage';

export function createTournamentStageRepository(base: string | undefined) {
  return async <K extends keyof typeof stageResponses>(
    id: string, section: K, params: Record<string, string>, signal?: AbortSignal,
  ): Promise<(typeof stageResponses)[K]['_output']> => {
    const response = await fetchJson(base, `/v1/live/tournament-stage/${encodeURIComponent(id)}/${section}?${new URLSearchParams(params)}`, signal);
    return stageResponses[section].parse(response) as (typeof stageResponses)[K]['_output'];
  };
}
const load = createTournamentStageRepository(process.env.EXPO_PUBLIC_BFF_URL);
export function useTournamentStage<K extends keyof typeof stageResponses>(
  id: string, section: K, params: Record<string, string> = {}, enabled = true,
) {
  return useQuery({
    queryKey: ['live-tournament-stage', id, section, params],
    queryFn: ({ signal }) => load(id, section, params, signal),
    enabled, staleTime: 60_000, retry: false,
  });
}
