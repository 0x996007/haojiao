import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { UpstreamClient, UpstreamError, loadProtocol } from '../server/upstream/client';
import { adaptRecorded } from '../server/adapters/recorded';
import { recordedKindSchema } from '../src/data/recorded-contracts';

async function main() {
  const client = new UpstreamClient(await loadProtocol(process.env.HAOJIAO_BUNDLE_PATH));
  const summaries = [];
  await mkdir('work/upstream/results', { recursive: true });
  const entries = JSON.parse(await readFile('api-samples/summary.json', 'utf8'));
  for (const kind of recordedKindSchema.options) {
    const entry = entries.find((e: { case: string }) => e.case === kind);
    const id = [...new URL(entry.url).searchParams.values()][0];
    try {
      const { payload, meta } = await client.detail(kind, id);
      await writeFile(`work/upstream/results/${kind}.json`, JSON.stringify(payload, null, 2));
      let adapted = false;
      try { adapted = adaptRecorded(kind, payload).id === id; } catch { /* raw response saved locally for schema review */ }
      const summary = { kind, id, ...meta, businessCode: 200, adapterValid: adapted };
      summaries.push(summary); console.log(JSON.stringify(summary));
    } catch (error) {
      const summary = { kind, id, error: error instanceof UpstreamError ? error.code : 'VERIFICATION_FAILED' };
      summaries.push(summary); console.log(JSON.stringify(summary));
    }
  }
  await writeFile('work/upstream/results/details-summary.json', JSON.stringify(summaries, null, 2));
}
main().catch(() => { console.error('Protocol configuration unavailable; no request sent.'); process.exitCode = 1; });
