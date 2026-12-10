import { ZodError } from 'zod';

export class DataError extends Error {
  constructor(public readonly code: 'config' | 'network' | 'timeout' | 'http' | 'format' | 'mismatch', message: string) {
    super(message);
    this.name = 'DataError';
  }
}

export function dataErrorMessage(error: Error | null): string {
  if (error instanceof ZodError) return '数据格式不符合当前页面要求，请刷新重试。不会自动切换为样例数据。';
  return error?.message ?? '数据暂不可用，请稍后重试。';
}

export async function fetchJson(baseUrl: string | undefined, path: string, signal?: AbortSignal, timeoutMs = 10000): Promise<unknown> {
  if (!baseUrl || !/^https?:\/\//.test(baseUrl)) throw new DataError('config', 'BFF 地址未配置，请在本地配置手机可访问的 HTTP/HTTPS 地址后重新启动。');
  const controller = new AbortController();
  let timedOut = false;
  const abort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener('abort', abort);
  const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, { signal: controller.signal });
    if (!response.ok) {
      const message = response.status === 404 ? '未找到该资料，请返回列表重新选择。'
        : response.status === 503 ? '数据服务暂不可用或尚未接通真实数据，请稍后重试。'
        : response.status === 400 ? '查询条件无效，请清除筛选或返回列表重新选择。'
        : `数据服务返回 HTTP ${response.status}，请稍后重试。`;
      throw new DataError('http', message);
    }
    try { return await response.json(); }
    catch (error) {
      if (controller.signal.aborted) throw error;
      throw new DataError('format', '数据服务返回了无法读取的内容，请稍后重试。');
    }
  } catch (error) {
    if (signal?.aborted) throw error;
    if (timedOut) throw new DataError('timeout', '请求超时，请检查手机与本地数据服务的连接后重试。');
    if (error instanceof DataError) throw error;
    throw new DataError('network', '无法连接数据服务，请检查网络、BFF 是否启动及手机与电脑是否同网。');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}
