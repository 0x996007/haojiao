import { writeFile, mkdir } from 'node:fs/promises';
import { UpstreamClient, UpstreamError, loadProtocol } from '../server/upstream/client';
async function main() {
  const client = new UpstreamClient(await loadProtocol(process.env.HAOJIAO_BUNDLE_PATH));
  const cases = [
    { name: 'schedule', path: '/api/v2/match/list_index', body: { game_id: 't2Ud5pOQlscKLbRC', zone_id: [], level: [], start_time: Date.parse('2026-12-07T00:00:00+08:00'), end_time: Date.parse('2026-12-13T23:59:59.999+08:00'), platform: 'h5' } },
    { name: 'calendar', path: '/api/v1/match/match_calendar', body: { game_id: 't2Ud5pOQlscKLbRC', date: ['2026-11', '2026-12', '2027-01'], platform: 'h5' } },
  ];
  const summaries = [];
  await mkdir('work/upstream/results', { recursive: true });
  for (const item of cases) {
    try {
      const { payload, meta } = await client.request(item.path, 'POST', item.body);
      await writeFile(`work/upstream/results/${item.name}.json`, JSON.stringify(payload, null, 2));
      const summary = { name: item.name, path: item.path, request: item.body, ...meta, businessCode: 200 };
      summaries.push(summary); console.log(JSON.stringify(summary));
    } catch (error) {
      const summary = { name: item.name, path: item.path, request: item.body, error: error instanceof UpstreamError ? error.code : 'VERIFICATION_FAILED' };
      summaries.push(summary); console.log(JSON.stringify(summary));
    }
  }
  await writeFile('work/upstream/results/schedule-summary.json', JSON.stringify(summaries, null, 2));
}
main().catch(() => { console.error('Protocol configuration unavailable; no request sent.'); process.exitCode = 1; });
