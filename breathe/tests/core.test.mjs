// Unit tests for the domain logic. Run: node --test breathe/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';
import * as F from '../js/fmt.js';

const T0 = new Date(2026, 0, 10, 8, 0, 0).getTime();
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('default baseline costs: 0.13 per cigarette, 2.60/day, 78.00 per 30 days', () => {
  const c = C.rateCosts(C.DEFAULT_RATE);
  near(c.perCig, 0.13); near(c.daily, 2.6); near(c.monthly, 78);
});

test('start → elapsed is timestamp based, accurate to the second', () => {
  const s = C.defaultState(T0);
  const r = C.startAttempt(s, T0, T0);
  assert.ok(r.ok);
  const later = T0 + 3 * C.DAY + 4 * C.HOUR + 5 * C.MIN + 6 * C.SEC;
  assert.equal(C.attemptDuration(r.attempt, later), later - T0);
  assert.deepEqual(F.split(C.attemptDuration(r.attempt, later)), { d: 3, h: 4, m: 5, s: 6 });
});

test('only one active attempt; no future starts; no overlap with previous', () => {
  const s = C.defaultState(T0);
  assert.ok(C.startAttempt(s, T0, T0).ok);
  assert.equal(C.startAttempt(s, T0, T0).ok, false);
  C.endAttempt(s, T0 + C.HOUR);
  assert.equal(C.startAttempt(s, T0 + 2 * C.HOUR, T0 + C.HOUR).ok, false, 'future');
  assert.equal(C.startAttempt(s, T0 + 30 * C.MIN, T0 + 2 * C.HOUR).ok, false, 'overlap');
  const r = C.startAttempt(s, T0 + C.HOUR, T0 + 2 * C.HOUR);
  assert.ok(r.ok); assert.equal(r.attempt.number, 2);
});

test('ending archives with exact end, duration; history preserved', () => {
  const s = C.defaultState(T0);
  C.startAttempt(s, T0, T0);
  const end = T0 + 26 * C.HOUR + 1234;
  const r = C.endAttempt(s, end);
  assert.equal(r.attempt.end, end);
  assert.equal(r.attempt.duration, end - T0);
  assert.equal(r.attempt.status, 'ended');
  C.startAttempt(s, end + C.HOUR, end + C.HOUR);
  assert.equal(s.attempts.length, 2);
  assert.equal(C.activeAttempt(s).number, 2);
});

test('savings: one day = 20 cigarettes = 2.60 JOD; totals do not double count', () => {
  const s = C.defaultState(T0);
  C.startAttempt(s, T0, T0);
  C.endAttempt(s, T0 + C.DAY);
  C.startAttempt(s, T0 + 2 * C.DAY, T0 + 2 * C.DAY);
  const now = T0 + 2.5 * C.DAY;
  const t = C.smokingTotals(s, now);
  near(t.cigs, 30); near(t.money.JOD, 3.9);
  assert.equal(t.totalMs, 1.5 * C.DAY, 'gap between attempts is not smoke-free time');
  // window covering everything equals totals
  const w = C.smokingWithin(s, T0 - C.DAY, now + C.DAY, now);
  near(w.cigs, 30); assert.equal(w.ms, 1.5 * C.DAY);
});

test('settings change keeps historical rates for previous periods', () => {
  const s = C.defaultState(T0);
  C.startAttempt(s, T0, T0);
  assert.ok(C.setRate(s, { cigsPerDay: 10, cigsPerPack: 20, packPrice: 4, currency: 'JOD' }, T0 + C.DAY).ok);
  const sv = C.attemptSavings(s, C.activeAttempt(s), T0 + 2 * C.DAY);
  near(sv.cigs, 20 + 10);
  near(sv.money.JOD, 2.6 + 2.0);
});

test('first settings edit with no history replaces the baseline', () => {
  const s = C.defaultState(T0);
  C.setRate(s, { cigsPerDay: '١٥', cigsPerPack: '20', packPrice: '3,00', currency: 'jod' }, T0);
  assert.equal(s.rates.length, 1);
  assert.equal(s.rates[0].cigsPerDay, 15);
  assert.equal(s.rates[0].packPrice, 3);
});

test('rate validation rejects bad input', () => {
  assert.equal(C.validateRate({ cigsPerDay: 0, cigsPerPack: 20, packPrice: 2, currency: 'JOD' }).ok, false);
  assert.equal(C.validateRate({ cigsPerDay: 5, cigsPerPack: 2.5, packPrice: 2, currency: 'JOD' }).ok, false);
  assert.equal(C.validateRate({ cigsPerDay: 5, cigsPerPack: 20, packPrice: 'abc', currency: 'JOD' }).ok, false);
});

test('gathering needs an active attempt; success keeps the attempt running', () => {
  const s = C.defaultState(T0);
  assert.equal(C.startGathering(s, T0).ok, false);
  C.startAttempt(s, T0, T0);
  assert.ok(C.startGathering(s, T0 + C.HOUR).ok);
  assert.equal(C.startGathering(s, T0 + C.HOUR).ok, false);
  const r = C.endGatheringSuccess(s, T0 + 3 * C.HOUR);
  assert.equal(r.gathering.duration, 2 * C.HOUR);
  assert.ok(C.activeAttempt(s));
  const st = C.gatheringStats(s);
  assert.equal(st.successful, 1); assert.equal(st.successMs, 2 * C.HOUR);
});

test('smoking during a gathering ends + archives the attempt and fails the gathering', () => {
  const s = C.defaultState(T0);
  C.startAttempt(s, T0, T0);
  C.startGathering(s, T0 + C.HOUR);
  const now = T0 + 2 * C.HOUR;
  const r = C.smokedDuringGathering(s, now);
  assert.equal(r.gathering.status, 'failed');
  assert.equal(r.attempt.status, 'ended');
  assert.equal(r.attempt.end, now);
  assert.equal(r.attempt.endReason, 'gathering');
  assert.equal(C.activeAttempt(s), null);
  assert.equal(C.gatheringStats(s).successful, 0);
});

test('manually ending an attempt also closes a running gathering as unsuccessful', () => {
  const s = C.defaultState(T0);
  C.startAttempt(s, T0, T0);
  C.startGathering(s, T0 + C.HOUR);
  C.endAttempt(s, T0 + 2 * C.HOUR);
  assert.equal(s.gatherings[0].status, 'failed');
});

test('urge timer is independent and remaining is timestamp based', () => {
  const s = C.defaultState(T0);
  C.startAttempt(s, T0, T0);
  C.startUrge(s, T0 + 10 * C.MIN);
  assert.equal(C.urgeRemaining(s.activeUrge, T0 + 12 * C.MIN), 3 * C.MIN);
  assert.equal(C.urgeRemaining(s.activeUrge, T0 + 20 * C.MIN), 0);
  C.toggleUrgeAction(s, 'water', T0 + 11 * C.MIN);
  const r = C.finishUrge(s, 'overcome', T0 + 20 * C.MIN);
  assert.ok(r.urge.completed);
  assert.equal(r.urge.end - r.urge.start, C.URGE_MS);
  assert.ok(r.urge.actions.water);
  assert.equal(s.activeUrge, null);
  assert.ok(C.activeAttempt(s), 'urge does not touch the quit attempt');
  assert.equal(C.urgeStats(s).overcome, 1);
});

test('smoking achievements persist after the attempt ends', () => {
  const s = C.defaultState(T0);
  C.startAttempt(s, T0, T0);
  C.endAttempt(s, T0 + 25 * C.HOUR);
  const a = C.smokeAchievements(s, T0 + 100 * C.DAY);
  const byId = Object.fromEntries(a.map((m) => [m.id, m]));
  assert.ok(byId.h1.achieved && byId.h24.achieved);
  assert.equal(byId.h24.achievedAt, T0 + 24 * C.HOUR);
  assert.equal(byId.d3.achieved, false);
});

test('dive validation, add / edit / delete and stats', () => {
  const s = C.defaultState(T0);
  const bad = C.addDive(s, { date: '2099-01-01', location: '', depth: '-3', type: 'x' }, [], T0);
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.date && bad.errors.location && bad.errors.depth && bad.errors.type);
  const a = C.addDive(s, { date: '2026-01-05', location: 'العقبة', depth: '١٢.٥', holdMin: '1', holdSec: '15', type: 'cwt', buddy: true }, [], T0);
  assert.ok(a.ok, JSON.stringify(a.errors));
  assert.equal(a.dive.depth, 12.5); assert.equal(a.dive.holdSec, 75);
  C.addDive(s, { date: '2026-01-08', location: 'Aqaba', depth: '8', type: 'fun' }, [], T0);
  let st = C.diveStats(s.dives);
  assert.equal(st.total, 2); assert.equal(st.maxDepth, 12.5); assert.equal(st.bestHold, 75); assert.equal(st.last.date, '2026-01-08');
  assert.ok(C.updateDive(s, a.dive.id, { date: '2026-01-05', location: 'العقبة', depth: '10', holdMin: '0', holdSec: '50', type: 'cwt' }, undefined, T0).ok);
  st = C.diveStats(s.dives);
  assert.equal(st.maxDepth, 10); assert.equal(st.bestHold, 50);
  C.deleteDive(s, a.dive.id);
  assert.equal(s.dives.length, 1);
  assert.equal(C.validateDive({ date: '2026-01-01', location: 'x', holdMin: '1', holdSec: '75', type: 'cwt' }, T0).ok, false);
});

test('dive milestones are consistency based', () => {
  const s = C.defaultState(T0);
  for (let i = 1; i <= 5; i++) C.addDive(s, { date: `2026-01-0${i}`, location: `L${i % 3}`, depth: '5', type: 'fun', buddy: true }, [], T0);
  const a = Object.fromEntries(C.diveAchievements(s).map((m) => [m.id, m]));
  assert.ok(a.first.achieved && a.log5.achieved && a.buddy5.achieved && a.places3.achieved);
  assert.equal(a.log10.achieved, false);
  assert.equal(a.log10.value, 5);
});

test('period buckets & clipped smoke-free time', () => {
  const now = new Date(2026, 5, 15, 12).getTime();
  assert.equal(C.periodBuckets('week', now).length, 7);
  assert.equal(C.periodBuckets('month', now).length, 30);
  const y = C.periodBuckets('year', now);
  assert.equal(y.length, 12);
  assert.equal(new Date(y[11].start).getMonth(), 5);
  const s = C.defaultState(now);
  C.startAttempt(s, now - 10 * C.DAY, now);
  const w = C.smokingPeriod(s, 'week', now);
  const weekStart = w.from;
  assert.equal(w.ms, now - weekStart, 'clipped to the window, up to now');
  const sumBuckets = w.buckets.reduce((x, b) => x + b.ms, 0);
  assert.equal(sumBuckets, w.ms);
});

test('formatting always uses English digits', () => {
  const t = new Date(2026, 11, 7, 21, 5, 9).getTime();
  for (const s of [F.date(t), F.time(t), F.timeSec(t), F.dateShort(t), F.monthYear(t), F.dur(3 * C.DAY + 5000), F.money(1234.5), F.clock(65000)]) {
    assert.ok(!/[٠-٩۰-۹]/.test(s), s);
    assert.ok(/[0-9]/.test(s), s);
  }
  assert.equal(F.money(78), '78.00');
  assert.equal(C.latinDigits('٢٠٢٦'), '2026');
});

test('normalizeState repairs duplicate actives and rejects garbage', () => {
  assert.throws(() => C.normalizeState({ attempts: 'x' }));
  const s = C.defaultState(T0);
  s.attempts.push({ id: 'a', number: 1, start: T0, end: null, status: 'active' }, { id: 'b', number: 2, start: T0 + 5, end: null, status: 'active' });
  const n = C.normalizeState(JSON.parse(JSON.stringify(s)));
  assert.equal(n.attempts.filter((a) => a.status === 'active').length, 1);
});
