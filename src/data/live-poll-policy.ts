export const LIVE_POLL_MS = 30_000;

export function livePollAllowed(active: boolean, status: number | null | undefined, seedLive = false) {
  return active && (status === 2 || (status === undefined && seedLive));
}
export function livePollInterval(active: boolean, status: number | null | undefined, failed: boolean) {
  return livePollAllowed(active,status) && !failed ? LIVE_POLL_MS : false;
}
export function intersectsViewport(top: number, height: number, viewportTop: number, viewportHeight: number) {
  return height > 0 && viewportHeight > 0 && top < viewportTop + viewportHeight && top + height > viewportTop;
}
