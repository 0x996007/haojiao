import assert from 'node:assert/strict';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import { createBff } from '../server/app';
import { UpstreamClient } from '../server/upstream/client';
import { adaptStages, adaptStandings } from '../server/upstream/tournament-stage';
import { createLiveDirectoryRepository } from '../src/data/live-repository';
import { createTournamentStageRepository } from '../src/data/tournament-stage-repository';

const at = '2026-12-10T12:00:00Z';
const envelope = (data: unknown) => ({ code: 200, data });
test('阶段保留原顺序、分组与空日期，拒绝跨赛事和阶段归属', () => {
  const group = { unique_id: 'G', stage_id: 'S', tournament_id: 'T', group_name: '分组' };
  const row = { unique_id: 'S', stage_name: '阶段', group_list: [group] };
  const result = adaptStages(envelope([row, { unique_id: 'A' }]), 'T', at);
  assert.deepEqual(result.stages.map(s => s.id), ['S','A']);
  assert.deepEqual(result.stages[0].groups, [{ id: 'G', name: '分组' }]);
  assert.equal(result.stages[0].start, null);
  assert.throws(() => adaptStages(envelope([row]), 'Other', at), /UPSTREAM_SCHEMA_INVALID/);
  assert.deepEqual(adaptStages(envelope(null), 'T', at).stages, []);
});
test('积分使用原站胜负平倍率，保留空成绩与晋级显示开关', () => {
  const row = { participant_info: { participant_id: 'A', name_short: 'A' }, win: 2, lose: 1, draw: 3, promotion_status: 2 };
  const table = { unique_id: 'I', group_id: 'G', stage_id: 'S', tournament_id: 'T', score_multiplier: [3, 1, 2],
    is_show_promoted: true, is_use_draw: true, integral_list: [row, { ...row, win: null, promotion_status: 99 }] };
  const [first] = adaptStandings(envelope([table]), 'T', 'S', at).tables;
  assert.equal(first.rows[0].points, 13);
  assert.equal(first.rows[0].promotion, '晋级');
  assert.equal(first.rows[1].points, null);
  assert.equal(first.rows[1].promotion, null);
  assert.equal(adaptStandings(envelope([{...table, is_show_promoted:false, score_multiplier:null}]), 'T', 'S', at).tables[0].rows[0].points, null);
  assert.throws(() => adaptStandings(envelope([table]), 'T', 'Other', at), /UPSTREAM_SCHEMA_INVALID/);
});
test('正常目录与赛事详情 BFF 转发筛选和分页，拒绝非法参数且失败无回退', async () => {
  const requests: {path:string;body:Record<string,unknown>}[] = [];
  let denied = false;
  const upstream = new UpstreamClient({ signingValue:'test', key:Buffer.alloc(16), iv:Buffer.alloc(16), version:'test' }, async (url, init) => {
    const path = new URL(String(url)).pathname;
    requests.push({ path, body: init?.body ? JSON.parse(String(init.body)) : Object.fromEntries(new URL(String(url)).searchParams) });
    if (denied) return new Response('', { status: 403 });
    return Response.json(envelope(path.endsWith('/list') || path.endsWith('/list_visitor') ? { count: 0, list: [] } : []));
  });
  const server = createBff('live', undefined, upstream);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    await createLiveDirectoryRepository(base).directory('tournament','联赛',2,undefined,{region:'CN',level:'S',year:'2026',eventStatus:'3'});
    const dir = requests[0].body;
    assert.deepEqual([dir.zone_ids,dir.levels,dir.year,dir.tournament_status,dir.page,dir.start_time_sort], [['IIerS4nJPeymSOTF'],['S'],['2026'],[3],2,'desc']);
    const load = createTournamentStageRepository(base);
    assert.deepEqual((await load('T','stages',{})).stages,[]);
    assert.deepEqual((await load('T','standings',{stage:'S'})).tables,[]);
    assert.equal((await load('T','matches',{stage:'S',group:'G',page:'2'})).total,0);
    assert.deepEqual(requests[2].body,{tournament_id:'T',stage_id:'S'});
    assert.deepEqual([requests[3].body.stage_ids,requests[3].body.group_id,requests[3].body.page],[['S'],'G',2]);
    assert.equal((await fetch(base+'/v1/live/catalog/team?eventStatus=3')).status,400);
    assert.equal((await fetch(base+'/v1/live/tournament-stage/T/matches?stage=S&page=0')).status,400);
    denied = true;
    await assert.rejects(load('T','standings',{stage:'S'}));
    assert.equal(requests.length,5);
  } finally {
    await new Promise<void>(resolve=>server.close(()=>resolve()));
  }
});
