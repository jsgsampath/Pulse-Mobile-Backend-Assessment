export function estimateServerClockOffset(serverTime: string, requestStartedAt: number, responseReceivedAt: number) {
  const serverTimeMs = Date.parse(serverTime);
  if (!Number.isFinite(serverTimeMs)) return 0;
  const requestMidpoint = requestStartedAt + Math.max(0, responseReceivedAt - requestStartedAt) / 2;
  return serverTimeMs - requestMidpoint;
}

export function elapsedSecondsFromStart(startedAt: string, serverClockOffsetMs: number, clientNowMs = Date.now()) {
  const startedAtMs = Date.parse(startedAt);
  if (!Number.isFinite(startedAtMs)) return 0;
  return Math.max(0, Math.floor((clientNowMs + serverClockOffsetMs - startedAtMs) / 1000));
}

export function formatStopwatchDuration(totalSeconds: number) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  return `${twoDigits(hours)}:${twoDigits(minutes)}:${twoDigits(seconds)}`;
}
