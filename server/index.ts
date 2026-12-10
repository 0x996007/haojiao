import { UpstreamClient, loadProtocol } from './upstream/client';
import { createBff } from './app';
const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const host = process.env.BFF_HOST ?? '127.0.0.1';
const mode = process.env.BFF_DATA_MODE ?? 'live';
async function main() {
  const upstream = mode !== 'sample' ? new UpstreamClient(await loadProtocol(process.env.HAOJIAO_BUNDLE_PATH ?? 'work/upstream/app.js')) : undefined;
  const server = createBff(mode, undefined, upstream);
  server.on('error', (error: NodeJS.ErrnoException) => {
    console.error(error.code === 'EADDRINUSE' ? `BFF 端口 ${port} 已被占用，请停止原开发服务后重试。` : `BFF 无法监听端口 ${port}（${error.code ?? 'UNKNOWN'}）。`);
    process.exitCode = 1;
    if (process.connected) process.disconnect?.();
  });
  server.listen(port, host, () => {
    process.send?.({ type: 'bff-ready', port, mode });
    console.log(`BFF listening on http://${host}:${port}; mode=${process.env.BFF_DATA_MODE ?? 'live'}`);
  });
}
main().catch(() => { console.error('BFF protocol configuration unavailable; check HAOJIAO_BUNDLE_PATH.'); process.exitCode = 1; });
