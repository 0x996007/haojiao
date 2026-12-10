import { loadProfile, loadPlayerRegions } from './upstream/profile-extras';
import { profileKind, profilePage, profileSection } from '../src/data/profile-extras';
import { loadAwards, loadTournamentStats, loadBracket } from './upstream/tournament-results';
import { loadStages, loadStandings, loadStageMatches } from './upstream/tournament-stage';
import { entityId, stageQuery, stageMatchesQuery, bracketQuery } from '../src/data/tournament-stage';
import { loadPreview } from './upstream/match-preview';
import { previewQuery } from '../src/data/match-preview';
import { loadMatchData } from './upstream/match-data';
import { calendarQuerySchema } from '../src/data/calendar';
import { loadCalendar, loadHotTournaments } from './upstream/calendar';
import { loadLiveSchedule, loadLiveDirectory } from './upstream/live-list';
import { playerDirectoryQuery, teamDirectoryQuery, tournamentDirectoryQuery } from '../src/data/live-contracts';
import { UpstreamClient, UpstreamError } from './upstream/client';
import { loadLiveDetail } from './upstream/details';
import { recordedKindSchema } from '../src/data/recorded-contracts';
import { loadRecordings, RecordingError, type RecordingLoader } from './recordings';
import { recordedSource } from './adapters/recorded';
import { directoryQuerySchema } from '../src/data/entity-contracts';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { scheduleQuerySchema } from '../src/data/contracts';
import { sampleRepository } from '../src/data/repository';

// This BFF deliberately does not guess upstream request parameters or credentials.
export function createBff(mode: string = 'sample', recordingLoader: RecordingLoader = loadRecordings, upstream?: UpstreamClient) {
  if (!['sample', 'hybrid', 'live'].includes(mode)) throw new Error('BFF_DATA_MODE must be sample, hybrid or live');
  const recorded: Record<string, string> = { team: 'team.json', player: 'player.json', tournament: 'tournament.json', match: 'match.json' };
  return createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    const send = (status: number, body: unknown) => { res.statusCode = status; res.end(JSON.stringify(body)); };
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    if (req.method !== 'GET') { send(405, { error: { code: 'METHOD_NOT_ALLOWED', message: '仅支持只读 GET 请求。' } }); return; }
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (url.pathname === '/health') { send(200, { status: 'ok', mode, upstreamConfigured: !!upstream, upstreamConnected: !!upstream?.lastSuccessAt, lastUpstreamSuccessAt: upstream?.lastSuccessAt ?? null }); return; }
      const preview = /^\/v1\/live\/match-preview\/([^/]+)$/.exec(url.pathname);
      if (preview) {
        const q = previewQuery.parse(Object.fromEntries(url.searchParams));
        if (mode === 'sample' || !upstream) throw new UpstreamError('UPSTREAM_NOT_CONFIGURED', 503);
        const controller = new AbortController();
        const cancel = () => { if (!res.writableEnded) controller.abort(); };
        res.once('close', cancel);
        try { send(200, await loadPreview(upstream, decodeURIComponent(preview[1]), q, controller.signal)); }
        finally { res.removeListener('close', cancel); }
        return;
      }
      if (url.pathname === '/v1/live/player-regions') {
        const {parent} = z.object({parent:entityId.optional()}).strict().parse(Object.fromEntries(url.searchParams));
        if (mode === 'sample' || !upstream) throw new UpstreamError('UPSTREAM_NOT_CONFIGURED',503);
        const controller = new AbortController();
        const cancel = () => { if (!res.writableEnded) controller.abort(); };
        res.once('close',cancel);
        try { send(200,await loadPlayerRegions(upstream,parent,controller.signal)); }
        finally { res.removeListener('close',cancel); }
        return;
      }
      const profile = /^\/v1\/live\/profile\/(team|player)\/([^/]+)\/([^/]+)$/.exec(url.pathname);
      if (profile) {
        const kind = profileKind.parse(profile[1]);
        const id = entityId.parse(decodeURIComponent(profile[2]));
        const section = profileSection.parse(profile[3]);
        const {page} = profilePage.parse(Object.fromEntries(url.searchParams));
        if (page !== 1 && section !== 'honors' && section !== 'matches') throw new UpstreamError('INVALID_INPUT',400);
        if (mode === 'sample' || !upstream) throw new UpstreamError('UPSTREAM_NOT_CONFIGURED',503);
        const controller = new AbortController();
        const cancel = () => { if (!res.writableEnded) controller.abort(); };
        res.once('close',cancel);
        try { send(200,await loadProfile(upstream,kind,id,section,page,controller.signal)); }
        finally { res.removeListener('close',cancel); }
        return;
      }
      const tournamentStage = /^\/v1\/live\/tournament-stage\/([^/]+)\/(stages|standings|matches|awards|stats|bracket)$/.exec(url.pathname);
      if (tournamentStage) {
        const id = entityId.parse(decodeURIComponent(tournamentStage[1]));
        const params = Object.fromEntries(url.searchParams);
        if (mode === 'sample' || !upstream) throw new UpstreamError('UPSTREAM_NOT_CONFIGURED', 503);
        const controller = new AbortController();
        const cancel = () => { if (!res.writableEnded) controller.abort(); };
        res.once('close', cancel);
        try {
          if (tournamentStage[2] === 'stages') {
            z.object({}).strict().parse(params);
            send(200, await loadStages(upstream, id, controller.signal));
          } else if (tournamentStage[2] === 'standings') {
            send(200, await loadStandings(upstream, id, stageQuery.parse(params).stage, controller.signal));
          } else if (tournamentStage[2] === 'bracket') {
            const q = bracketQuery.parse(params);
            send(200, await loadBracket(upstream, q.stage, q.group, controller.signal));
          } else if (tournamentStage[2] === 'awards' || tournamentStage[2] === 'stats') {
            z.object({}).strict().parse(params);
            const load = tournamentStage[2] === 'awards' ? loadAwards : loadTournamentStats;
            send(200, await load(upstream, id, controller.signal));
          } else {
            send(200, await loadStageMatches(upstream, id, stageMatchesQuery.parse(params), controller.signal));
          }
        } finally { res.removeListener('close', cancel); }
        return;
      }
      const matchData=/^\/v1\/live\/match-data\/([^/]+)$/.exec(url.pathname);
      if(matchData) {
        z.object({}).strict().parse(Object.fromEntries(url.searchParams));
        if(mode==='sample'||!upstream) throw new UpstreamError('UPSTREAM_NOT_CONFIGURED',503);
        const controller=new AbortController();const cancel=()=>{if(!res.writableEnded)controller.abort();};res.once('close',cancel);
        try {send(200,await loadMatchData(upstream,decodeURIComponent(matchData[1]),controller.signal));}
        finally {res.removeListener('close',cancel);}
        return;
      }
      const liveDetail = /^\/v1\/live\/details\/(team|player|tournament|match)\/([^/]+)$/.exec(url.pathname);
      if (liveDetail) {
        z.object({}).strict().parse(Object.fromEntries(url.searchParams));
        if (mode === 'sample' || !upstream) throw new UpstreamError('UPSTREAM_NOT_CONFIGURED', 503);
        const controller = new AbortController();
        const cancel = () => { if (!res.writableEnded) controller.abort(); };
        res.once('close', cancel);
        try { send(200, await loadLiveDetail(upstream, recordedKindSchema.parse(liveDetail[1]), decodeURIComponent(liveDetail[2]), controller.signal)); }
        finally { res.removeListener('close', cancel); }
        return;
      }
      if (url.pathname === '/v1/live/calendar' || url.pathname === '/v1/live/hot-tournaments') {
        if(mode==='sample'||!upstream) throw new UpstreamError('UPSTREAM_NOT_CONFIGURED',503);
        const controller=new AbortController();
        const cancel=()=>{if(!res.writableEnded)controller.abort();};res.once('close',cancel);
        try {
          const params=Object.fromEntries(url.searchParams);
          if(url.pathname==='/v1/live/calendar') send(200,await loadCalendar(upstream,calendarQuerySchema.strict().parse(params),controller.signal));
          else { z.object({}).strict().parse(params);send(200,await loadHotTournaments(upstream,controller.signal)); }
        } finally {res.removeListener('close',cancel);}
        return;
      }
      const liveCatalog = /^\/v1\/live\/catalog\/(team|player|tournament)$/.exec(url.pathname);
      if ((url.pathname === '/v1/schedule' && mode === 'live') || liveCatalog) {
        if (mode === 'sample' || !upstream) throw new UpstreamError('UPSTREAM_NOT_CONFIGURED', 503);
        const controller = new AbortController();
        const cancel = () => { if (!res.writableEnded) controller.abort(); };
        res.once('close', cancel);
        try {
          const params = Object.fromEntries(url.searchParams);
          send(200, liveCatalog ? await loadLiveDirectory(upstream, liveCatalog[1] as 'team'|'player'|'tournament', (liveCatalog[1] === 'tournament' ? tournamentDirectoryQuery : liveCatalog[1] === 'team' ? teamDirectoryQuery : playerDirectoryQuery).parse(params), controller.signal) : await loadLiveSchedule(upstream, scheduleQuerySchema.strict().parse(params), controller.signal));
        } finally { res.removeListener('close', cancel); }
        return;
      }
      if (mode === 'live') {
        send(503, { error: { code: 'UPSTREAM_NOT_CONFIGURED', message: '此路由尚未提供实时版本；不会自动返回样例。' } }); return;
      }
      if (url.pathname === '/v1/recordings' || /^\/v1\/adapted\/(team|player|tournament|match)\/[^/]+$/.test(url.pathname)) {
        z.object({}).strict().parse(Object.fromEntries(url.searchParams));
        const records = await recordingLoader();
        if (url.pathname === '/v1/recordings') {
          send(200, { items: records.map(d => ({ kind: d.kind, id: d.id, name: d.name, available: true })), source: recordedSource() }); return;
        }
        const [, , , kind, encodedId] = url.pathname.split('/');
        const detail = records.find(d => d.kind === kind && d.id === decodeURIComponent(encodedId));
        if (!detail) { send(404, { error: { code: 'RECORDING_NOT_FOUND', message: 'No recorded detail for this ID.' } }); return; }
        send(200, detail); return;
      }
      if (url.pathname === '/v1/schedule') {
        const params = Object.fromEntries(url.searchParams);
        const result = await sampleRepository.schedule(scheduleQuerySchema.strict().parse(params));
        send(200, result); return;
      }
      const match = /^\/v1\/matches\/([^/]+)$/.exec(url.pathname);
      if (match) {
        try { send(200, await sampleRepository.match(decodeURIComponent(match[1]))); }
        catch { send(404, { error: { code: 'NOT_FOUND', message: '未找到这场样例比赛。' } }); }
        return;
      }
      const catalog = /^\/v1\/catalog\/(tournament|team|player)$/.exec(url.pathname);
      if (catalog) {
        const kind = catalog[1] as 'tournament' | 'team' | 'player';
        send(200, await sampleRepository.directory(kind, directoryQuerySchema.strict().parse(Object.fromEntries(url.searchParams)))); return;
      }
      const entity = /^\/v1\/entities\/(tournament|team|player)\/([^/]+)$/.exec(url.pathname);
      if (entity) {
        const kind = entity[1] as 'tournament' | 'team' | 'player';
        try { send(200, await sampleRepository.entity(kind, decodeURIComponent(entity[2]))); }
        catch { send(404, { error: { code: 'NOT_FOUND', message: '未找到该实体资料。' } }); }
        return;
      }
      const snapshot = /^\/v1\/recorded\/(team|player|tournament|match)$/.exec(url.pathname);
      if (snapshot) {
        const payload = JSON.parse(await readFile(new URL(`../api-samples/${recorded[snapshot[1]]}`, import.meta.url), 'utf8'));
        z.object({ code: z.literal(200), data: z.record(z.string(), z.unknown()) }).parse(payload);
        send(200, { source: { mode: 'recorded', label: '已录制响应样例 · 非实时', snapshotId: 'upstream-2026-12-10', capturedOn: '2026-12-10' }, payload }); return;
      }
      send(404, { error: { code: 'NOT_FOUND', message: '接口不存在。' } });
    } catch (error) {
      if (error instanceof UpstreamError) send(error.status, { error: { code: error.code, message: '上游请求未成功，未返回样例；请检查本地服务配置或稍后重试。' } });
      else if (error instanceof RecordingError) send(502, { error: { code: 'RECORDING_INVALID', message: error.message } });
      else if (error instanceof URIError) send(400, { error: { code: 'INVALID_INPUT', message: 'Invalid URL encoding.' } });
      else if (error instanceof z.ZodError) send(400, { error: { code: 'INVALID_INPUT', message: '参数格式或范围不正确。' } });
      else send(500, { error: { code: 'INTERNAL_ERROR', message: '数据服务暂时不可用。' } });
    }
  });
}
