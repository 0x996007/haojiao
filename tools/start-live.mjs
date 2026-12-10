import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';

const children = new Set();
let stopping = false;
async function stop(code = 0) {
 if (stopping) return;
 stopping = true;
 await Promise.all([...children].map(child => new Promise(resolve => {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return resolve();
  const timer = setTimeout(() => { child.kill('SIGKILL'); }, 3000);
  child.once('exit', () => { clearTimeout(timer); resolve(); });
  child.kill('SIGTERM');
 })));
 process.exit(code);
}
function run(command, args, env = {}, ipc = false) {
 const child = spawn(command, args, { stdio: ipc ? ['inherit', 'inherit', 'inherit', 'ipc'] : 'inherit', env: { ...process.env, ...env } });
 children.add(child);
 child.once('exit', () => children.delete(child));
 child.once('error', () => { console.error('开发服务进程启动失败，请检查运行环境。'); void stop(1); });
 return child;
}
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());
async function checkPort(port, host, label) {
 await new Promise((resolve, reject) => {
  const probe = createServer();
  probe.once('error', error => reject(new Error(error.code === 'EADDRINUSE'
   ? `${label}端口 ${port} 已被占用。请先在原开发终端按 Ctrl+C，再运行 npm start；不会关闭其他进程。`
   : `${label}端口 ${port} 无法监听（${error.code}）。`)));
  probe.listen(port, host, () => probe.close(error => error ? reject(error) : resolve()));
 });
}
async function main() {
 const port = Number(process.env.PORT ?? 3001);
 const expoPort = Number(process.env.EXPO_PORT ?? 8081);
 for (const value of [port, expoPort]) if (!Number.isInteger(value) || value < 1 || value > 65535) throw new Error('PORT / EXPO_PORT 必须是 1–65535 的整数。');
 if (port === expoPort) throw new Error('BFF 与 Expo 不能使用同一个端口。');
 await checkPort(port, '0.0.0.0', 'BFF');
 await checkPort(expoPort, '::', 'Expo');
 if (!existsSync(process.env.HAOJIAO_BUNDLE_PATH ?? 'work/upstream/app.js')) {
  const code = await new Promise(resolve => run('python3', ['tools/prepare_upstream.py']).once('exit', resolve));
  if (code !== 0) throw new Error('无法准备公开协议文件，真实模式未启动。');
 }
 const addresses = Object.entries(networkInterfaces()).filter(([name]) => !name.startsWith('utun')).flatMap(([, items]) => items ?? []).filter(x => x.family === 'IPv4' && !x.internal);
 const host = process.env.REACT_NATIVE_PACKAGER_HOSTNAME ?? addresses[0]?.address;
 if (!host) throw new Error('未找到局域网 IPv4，请设置 REACT_NATIVE_PACKAGER_HOSTNAME 为手机可访问的电脑地址。');
 const bff = run(process.execPath, ['--use-env-proxy', '--import', 'tsx', 'server/index.ts'], { BFF_DATA_MODE: 'live', BFF_HOST: '0.0.0.0', PORT: String(port) }, true);
 bff.once('exit', code => { if (!stopping) void stop(code || 1); });
 // Only this child can announce readiness, after its own listen succeeds.
 await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('真实 BFF 启动超时，请检查协议配置。')), 10000);
  bff.once('exit', () => { clearTimeout(timer); reject(new Error('真实 BFF 未能启动。')); });
  bff.on('message', message => {
   if (message?.type === 'bff-ready' && message.port === port && message.mode === 'live') { clearTimeout(timer); resolve(); }
  });
 });
 if (stopping) return;
 console.log(`真实数据已启用：BFF http://${host}:${port}；手机需与电脑在同一局域网。`);
 const expo = run(process.execPath, ['node_modules/expo/bin/cli', 'start', '--go', '--lan', '--clear', '--port', String(expoPort)], {
  EXPO_PUBLIC_DATA_MODE: 'bff', EXPO_PUBLIC_BFF_URL: `http://${host}:${port}`, REACT_NATIVE_PACKAGER_HOSTNAME: host,
 });
 expo.once('exit', code => { if (!stopping) void stop(code ?? 1); });
}
main().catch(error => { console.error(error.message); void stop(1); });
