import assert from 'node:assert/strict';
import test from 'node:test';
import { elapsedSecondsFromStart, estimateServerClockOffset, formatStopwatchDuration } from '../services/callTimer';

const start = '2026-01-01T00:00:00.000Z';
const startMs = Date.parse(start);

test('formats elapsed time as HH:MM:SS across minute and hour boundaries', () => {
  const cases: Array<[number, string]> = [
    [1, '00:00:01'], [2, '00:00:02'], [59, '00:00:59'], [60, '00:01:00'],
    [106, '00:01:46'], [3599, '00:59:59'], [3600, '01:00:00'], [5136, '01:25:36'],
  ];
  for (const [seconds, expected] of cases) assert.equal(formatStopwatchDuration(seconds), expected);
});

test('derives each display value from the server start timestamp rather than a ticking counter', () => {
  assert.equal(elapsedSecondsFromStart(start, 0, startMs + 59_999), 59);
  assert.equal(elapsedSecondsFromStart(start, 0, startMs + 60_000), 60);
  assert.equal(elapsedSecondsFromStart(start, 0, startMs + 61_000), 61);
  assert.equal(elapsedSecondsFromStart(start, 0, startMs + 7_200_000), 7200);
});

test('corrects a device clock offset from the backend timestamp', () => {
  const offset = estimateServerClockOffset('2026-01-01T00:00:05.000Z', 1000, 1100);
  assert.equal(offset, startMs + 5_000 - 1_050);
  assert.equal(elapsedSecondsFromStart(start, offset, 1100), 5);
});

test('uses server time again after a long background pause without resetting elapsed time', () => {
  const beforeBackground = elapsedSecondsFromStart(start, 0, startMs + 3599_000);
  const afterResume = elapsedSecondsFromStart(start, 0, startMs + 3600_000);
  assert.equal(formatStopwatchDuration(beforeBackground), '00:59:59');
  assert.equal(formatStopwatchDuration(afterResume), '01:00:00');
});
