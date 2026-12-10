import { createBff } from './app';
const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const host = process.env.BFF_HOST ?? '127.0.0.1';
createBff(process.env.BFF_DATA_MODE ?? 'sample').listen(port, host, () => {
  console.log(`BFF listening on http://${host}:${port}; mode=${process.env.BFF_DATA_MODE ?? 'sample'}`);
});
