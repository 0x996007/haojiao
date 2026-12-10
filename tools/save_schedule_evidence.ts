import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { indexResponseSchema, calendarResponseSchema } from '../server/upstream/schedule';

async function main() {
  const list = indexResponseSchema.parse(JSON.parse(await readFile('work/upstream/results/schedule.json', 'utf8')));
  const calendar = calendarResponseSchema.parse(JSON.parse(await readFile('work/upstream/results/calendar.json', 'utf8')));
  await mkdir('api-samples/verified', { recursive: true });
  await writeFile('api-samples/verified/schedule.json', JSON.stringify(list, null, 2));
  await writeFile('api-samples/verified/calendar.json', JSON.stringify(calendar, null, 2));
  const details = JSON.parse(await readFile('work/upstream/results/details-summary.json', 'utf8'));
  const schedule = JSON.parse(await readFile('work/upstream/results/schedule-summary.json', 'utf8'));
  const bundle = JSON.parse(await readFile('work/upstream/source.json', 'utf8'));
  const evidence = { bundle, details, schedule, observed: { matches: list.data.length, returnedMonths: calendar.data.map(m => m.date), uniqueIds: new Set(list.data.map(m => m.unique_id)).size },
    limits: ['One default, unfiltered 7-day list_index request; pagination and full list/list_visitor not verified.', 'Calendar requested three months; absent months/days must not be interpreted as verified zero.', 'Fixtures are schema-projected responses; raw fields not used here are omitted.'] };
  await writeFile('reference/upstream-verification.json', JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify(evidence.observed));
}
main().catch(() => { console.error('Evidence schema validation failed; inspect local saved response.'); process.exitCode = 1; });
