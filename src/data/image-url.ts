const origin = 'https://files.haojiao.cc';
const pathPattern = /^\/(?:cms|wiki)\/(?:[\w.-]+\/)*[\w.-]+\.(?:png|jpe?g|webp|gif|avif)$/i;

/** Only verified public raster paths from the upstream CDN. */
export function imageUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const path = value.startsWith(origin + '/') ? value.slice(origin.length) : value;
  if (!pathPattern.test(path) || path.split('/').some(part => part === '.' || part === '..')) return null;
  return origin + path;
}
