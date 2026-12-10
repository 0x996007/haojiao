import type { DirectoryQuery, EntityKind } from './entity-contracts';
import { useQuery } from '@tanstack/react-query';
import type { ScheduleQuery } from './contracts';
import { dataMode, repository } from './repository';

export const scheduleKey = (q: ScheduleQuery) => ['schedule', dataMode, q] as const;
export function useSchedule(q: ScheduleQuery) {
  return useQuery({ queryKey: scheduleKey(q), refetchOnWindowFocus:false, queryFn: ({ signal }) => repository.schedule(q, signal), staleTime: 60_000, retry: false });
}
export function useMatch(id: string) {
  return useQuery({ queryKey: ['match', dataMode, id], queryFn: ({ signal }) => repository.match(id, signal), staleTime: 60_000, retry: false });
}

export const directoryKey = (kind: EntityKind, q: DirectoryQuery) => ['directory', dataMode, kind, q] as const;
export function useDirectory(kind: EntityKind, q: DirectoryQuery) {
  return useQuery({ queryKey: directoryKey(kind, q), queryFn: ({ signal }) => repository.directory(kind, q, signal), staleTime: 60_000, retry: false });
}
export function useEntity(kind: EntityKind, id: string) {
  return useQuery({ queryKey: ['entity', dataMode, kind, id], queryFn: ({ signal }) => repository.entity(kind, id, signal), staleTime: 60_000, retry: false });
}
