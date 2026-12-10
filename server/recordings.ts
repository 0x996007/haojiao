import { readFile } from 'node:fs/promises';
import { recordedKindSchema, type RecordedDetail } from '../src/data/recorded-contracts';
import { adaptRecorded, connectRecordedReferences } from './adapters/recorded';

export class RecordingError extends Error {}
export type RecordingLoader = () => Promise<RecordedDetail[]>;
export const loadRecordings: RecordingLoader = async () => {
  try {
    const details = await Promise.all(recordedKindSchema.options.map(async kind => adaptRecorded(kind,
      JSON.parse(await readFile(new URL(`../api-samples/${kind}.json`, import.meta.url), 'utf8')),
    )));
    return connectRecordedReferences(details);
  } catch {
    // Never log the raw upstream response or mistake an adapter error for invalid client input.
    throw new RecordingError('录制响应无法读取或不符合已验证的字段格式。');
  }
};
