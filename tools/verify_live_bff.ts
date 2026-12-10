import { readFile, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { createBff } from '../server/app';
import { loadProtocol, UpstreamClient } from '../server/upstream/client';
import { recordedDetailSchema } from '../src/data/recorded-contracts';
async function main() {
  const upstream = new UpstreamClient(await loadProtocol(process.env.HAOJIAO_BUNDLE_PATH));
  const server = createBff('hybrid', undefined, upstream);
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  try {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const seeds = JSON.parse(await readFile('api-samples/summary.json', 'utf8'));
    const evidence = [];
    for (const entry of seeds) {
      const id = [...new URL(entry.url).searchParams.values()][0];
      const response = await fetch(`${base}/v1/live/details/${entry.case}/${id}`);
      const body = await response.json();
      const parsed = recordedDetailSchema.safeParse(body);
      const result = { kind: entry.case, id, bffHttpStatus: response.status, valid: parsed.success && parsed.data.id === id && parsed.data.source.mode === 'live',
        source: parsed.success ? parsed.data.source : undefined, errorCode: !response.ok ? body.error?.code : undefined };
      evidence.push(result); console.log(JSON.stringify(result));
    }
    await writeFile('reference/live-bff-verification.json', JSON.stringify(evidence, null, 2));
  } finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
}
main().catch(() => { console.error('BFF verification failed; no protocol values logged.'); process.exitCode = 1; });
