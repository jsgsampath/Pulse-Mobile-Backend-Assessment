import { createHash } from 'node:crypto';
import request from 'supertest';
import type Database from 'better-sqlite3';
import { createDatabase, CALLER_PHONE, ASHA_ID } from '../src/database';
import { createApp } from '../src/app';

describe('Pulse API', () => {
  let db: Database.Database;
  let now: number;
  let app: ReturnType<typeof createApp>;
  let token: string;

  const login = async () => {
    await request(app).post('/auth/otp/request').send({ phone: CALLER_PHONE }).expect(200);
    const verified = await request(app).post('/auth/otp/verify').send({ phone: CALLER_PHONE, code: '123456' }).expect(200);
    return verified.body.data.token as string;
  };
  const auth = () => ({ Authorization: `Bearer ${token}` });
  const topUp = (amount: number) => request(app).post('/wallet/topups').set(auth()).send({ amount });
  const startCall = () => request(app).post('/calls').set(auth()).send({ listener_id: ASHA_ID });

  beforeEach(async () => {
    db = createDatabase();
    now = 1_800_000_000_000;
    app = createApp(db, { clock: () => now, otpGenerator: () => '123456', otpTtlSeconds: 300, nodeEnv: 'test' });
    token = await login();
  });
  afterEach(() => db.close());

  it('authenticates the seeded caller and protects wallet endpoints', async () => {
    await request(app).get('/wallet').expect(401);
    const result = await request(app).get('/wallet').set(auth()).expect(200);
    expect(result.body.data.balance).toBe(0);
  });

  it('returns the authenticated caller profile and reuses one account for a phone number', async () => {
    const profile = await request(app).get('/auth/me').set(auth()).expect(200);
    expect(profile.body.data).toMatchObject({ id: 'caller_seed', phoneNumber: CALLER_PHONE, accountStatus: 'active' });
    expect(Date.parse(profile.body.data.createdAt)).not.toBeNaN();
    expect(Date.parse(profile.body.data.updatedAt)).not.toBeNaN();
    await request(app).post('/auth/otp/request').send({ phone: CALLER_PHONE }).expect(200);
    const relogin = await request(app).post('/auth/otp/verify').send({ phone: CALLER_PHONE, code: '123456' }).expect(200);
    expect(relogin.body.data.userId).toBe(profile.body.data.id);
    expect((db.prepare('SELECT COUNT(*) AS count FROM users WHERE phone_number = ?').get(CALLER_PHONE) as { count: number }).count).toBe(1);
    await request(app).get('/auth/me').expect(401);
  });

  it('creates separate zero-balance wallets for additional caller phone numbers', async () => {
    const phone = '+910000000002';
    const requested = await request(app).post('/auth/otp/request').send({ phone }).expect(200);
    expect(requested.body.data.developmentCode).toBeUndefined();
    const verified = await request(app).post('/auth/otp/verify').send({ phone, code: '123456' }).expect(200);
    const secondAuth = { Authorization: `Bearer ${verified.body.data.token}` };
    expect((await request(app).get('/wallet').set(secondAuth).expect(200)).body.data.balance).toBe(0);
    await request(app).post('/wallet/topups').set(secondAuth).send({ amount: 7 }).expect(201);
    expect((await request(app).get('/wallet').set(secondAuth).expect(200)).body.data.balance).toBe(7);
    expect((await request(app).get('/wallet').set(auth()).expect(200)).body.data.balance).toBe(0);
  });

  it('rejects invalid and expired OTPs', async () => {
    const requested = await request(app).post('/auth/otp/request').send({ phone: CALLER_PHONE }).expect(200);
    expect(requested.body.data.developmentCode).toBeUndefined();
    await request(app).post('/auth/otp/verify').send({ phone: CALLER_PHONE, code: '000000' }).expect(401);
    await request(app).post('/auth/otp/request').send({ phone: CALLER_PHONE }).expect(200);
    now += 300_001;
    await request(app).post('/auth/otp/verify').send({ phone: CALLER_PHONE, code: '123456' }).expect(401);
  });

  it('validates top ups and records mock credit', async () => {
    await topUp(0).expect(400);
    await topUp(2.5).expect(400);
    const result = await topUp(10).expect(201);
    expect(result.body.data.balance).toBe(10);
    expect((db.prepare("SELECT COUNT(*) count FROM transactions WHERE kind = 'topup'").get() as { count: number }).count).toBe(1);
  });

  it('rejects a call with insufficient wallet balance', async () => {
    const result = await startCall().expect(409);
    expect(result.body.error.code).toBe('INSUFFICIENT_BALANCE');
  });

  it('returns the seeded listener and an owned call snapshot', async () => {
    const listeners = await request(app).get('/listeners').set(auth()).expect(200);
    expect(listeners.body.data).toHaveLength(1);
    expect(listeners.body.data[0].name).toBe('Asha');
    await topUp(2).expect(201);
    const started = await startCall().expect(201);
    const snapshot = await request(app).get(`/calls/${started.body.data.id}`).set(auth()).expect(200);
    expect(snapshot.body.data.status).toBe('active');
    expect(snapshot.body.data.elapsedSeconds).toBe(0);
    expect(snapshot.body.data.totalCharged).toBe(1);
    const history = await request(app).get('/calls/history').set(auth()).expect(200);
    expect(history.body.data.items[0]).toMatchObject({ id: started.body.data.id, status: 'active', durationSeconds: 0, endedAt: null });
    await request(app).post('/calls').set(auth()).send({ listener_id: 'another_listener' }).expect(404);
  });

  it('records a manually ended call with final duration, balances, and settled billing', async () => {
    await topUp(2).expect(201);
    const started = await startCall().expect(201);
    now += 65_432;
    const ended = await request(app).post(`/calls/${started.body.data.id}/end`).set(auth()).send({}).expect(200);
    expect(ended.body.data.durationSeconds).toBe(65);
    expect(ended.body.data.totalCharged).toBe(2);
    expect(ended.body.data.startWalletBalance).toBe(2);
    expect(ended.body.data.endingWalletBalance).toBe(0);
    expect(ended.body.data.endReason).toBe('manual');

    const history = await request(app).get('/calls/history').set(auth()).expect(200);
    expect(history.body.data.items).toHaveLength(1);
    expect(history.body.data.items[0]).toMatchObject({
      id: started.body.data.id, status: 'completed', durationSeconds: 65, totalCharged: 2,
      startWalletBalance: 2, endingWalletBalance: 0, endReason: 'manual',
    });
    expect(history.body.data.summary).toMatchObject({ totalCalls: 1, totalDurationSeconds: 65, totalMinutesTalked: 1.08, totalAmountSpent: 2, completedCalls: 1 });
  });

  it('reports server-settled history charges for a call lasting five minutes and thirty-two seconds', async () => {
    await topUp(8).expect(201);
    const started = await startCall().expect(201);
    now += 5 * 60_000 + 32_000;
    await request(app).post(`/calls/${started.body.data.id}/end`).set(auth()).send({}).expect(200);
    const history = await request(app).get('/calls/history').set(auth()).expect(200);
    expect(history.body.data.items[0]).toMatchObject({ durationSeconds: 332, totalCharged: 6 });
    expect(history.body.data.summary.totalAmountSpent).toBe(6);
  });

  it('charges only once when heartbeats repeat within one billing minute', async () => {
    await topUp(5).expect(201);
    const started = await startCall().expect(201);
    now += 15_000;
    await request(app).post(`/calls/${started.body.data.id}/heartbeat`).set(auth()).send({}).expect(200);
    now += 15_000;
    await request(app).post(`/calls/${started.body.data.id}/heartbeat`).set(auth()).send({}).expect(200);
    expect((db.prepare("SELECT COUNT(*) count FROM transactions WHERE kind = 'call_charge'").get() as { count: number }).count).toBe(1);
    expect((await request(app).get('/wallet').set(auth())).body.data.balance).toBe(4);
  });

  it('bills the second started minute at 61 seconds', async () => {
    await topUp(2).expect(201);
    const started = await startCall().expect(201);
    now += 61_000;
    const heartbeat = await request(app).post(`/calls/${started.body.data.id}/heartbeat`).set(auth()).send({}).expect(200);
    expect(heartbeat.body.data.totalCharged).toBe(2);
    expect(heartbeat.body.data.balance).toBe(0);
    expect(heartbeat.body.data.status).toBe('active');
  });

  it('keeps backend billing exact at minute and hour boundaries with connect charging', async () => {
    await topUp(100).expect(201);
    const started = await startCall().expect(201);
    const startMs = Date.parse(started.body.data.startedAt);
    const boundaries: Array<[number, number]> = [
      [59, 1], [60, 1], [61, 2], [120, 2], [121, 3], [61 * 60 + 46, 62],
    ];
    for (const [elapsedSeconds, expectedCharge] of boundaries) {
      now = startMs + elapsedSeconds * 1000;
      const response = await request(app).post(`/calls/${started.body.data.id}/heartbeat`).set(auth()).send({}).expect(200);
      expect(response.body.data.totalCharged).toBe(expectedCharge);
      expect(response.body.data.elapsedSeconds).toBe(elapsedSeconds);
    }
  });

  it('serializes concurrent heartbeats so the new minute is charged once', async () => {
    await topUp(3).expect(201);
    const started = await startCall().expect(201);
    now += 61_000;
    const path = `/calls/${started.body.data.id}/heartbeat`;
    const responses = await Promise.all([
      request(app).post(path).set(auth()).send({}),
      request(app).post(path).set(auth()).send({}),
    ]);
    expect(responses.map(response => response.status)).toEqual([200, 200]);
    expect((db.prepare("SELECT COUNT(*) count FROM transactions WHERE kind = 'call_charge'").get() as { count: number }).count).toBe(2);
    expect((await request(app).get('/wallet').set(auth())).body.data.balance).toBe(1);
  });

  it('automatically ends at the next minute charge when balance is zero without an extra debit', async () => {
    await topUp(1).expect(201);
    const started = await startCall().expect(201);
    expect(started.body.data.balance).toBe(0);
    now += 61_000;
    const heartbeat = await request(app).post(`/calls/${started.body.data.id}/heartbeat`).set(auth()).send({}).expect(200);
    expect(heartbeat.body.data.status).toBe('ended');
    expect(heartbeat.body.data.totalCharged).toBe(1);
    expect(heartbeat.body.data.balance).toBe(0);
    expect((db.prepare("SELECT COUNT(*) count FROM transactions WHERE kind = 'call_charge'").get() as { count: number }).count).toBe(1);
    const history = await request(app).get('/calls/history').set(auth()).expect(200);
    expect(history.body.data.items[0]).toMatchObject({ status: 'auto_ended', endReason: 'insufficient_balance', totalCharged: 1, endingWalletBalance: 0 });
  });

  it('makes duplicate start requests return the active call without duplicate charges', async () => {
    await topUp(3).expect(201);
    const first = await startCall().expect(201);
    const second = await startCall().expect(201);
    expect(second.body.data.id).toBe(first.body.data.id);
    expect((await request(app).get('/wallet').set(auth())).body.data.balance).toBe(2);
  });

  it('ends calls idempotently and heartbeats report a manually ended call', async () => {
    await topUp(2).expect(201);
    const started = await startCall().expect(201);
    now += 10_000;
    const firstEnd = await request(app).post(`/calls/${started.body.data.id}/end`).set(auth()).send({}).expect(200);
    const secondEnd = await request(app).post(`/calls/${started.body.data.id}/end`).set(auth()).send({}).expect(200);
    expect(secondEnd.body.data.status).toBe('ended');
    expect(secondEnd.body.data.endedAt).toBe(firstEnd.body.data.endedAt);
    now += 90_000;
    const heartbeat = await request(app).post(`/calls/${started.body.data.id}/heartbeat`).set(auth()).send({}).expect(200);
    expect(heartbeat.body.data.status).toBe('ended');
    expect(heartbeat.body.data.elapsedSeconds).toBe(10);
    expect(heartbeat.body.data.totalCharged).toBe(1);
    const history = await request(app).get('/calls/history').set(auth()).expect(200);
    expect(history.body.data.pagination.total).toBe(1);
    expect((db.prepare('SELECT COUNT(*) AS count FROM calls').get() as { count: number }).count).toBe(1);
  });

  it('paginates caller history newest first and keeps summary across pages', async () => {
    await topUp(5).expect(201);
    const first = await startCall().expect(201);
    now += 10_000;
    await request(app).post(`/calls/${first.body.data.id}/end`).set(auth()).send({}).expect(200);
    now += 1_000;
    const second = await startCall().expect(201);
    now += 10_000;
    await request(app).post(`/calls/${second.body.data.id}/end`).set(auth()).send({}).expect(200);

    const newest = await request(app).get('/calls/history?limit=1&offset=0').set(auth()).expect(200);
    expect(newest.body.data.items.map((item: { id: string }) => item.id)).toEqual([second.body.data.id]);
    expect(newest.body.data.pagination).toMatchObject({ limit: 1, offset: 0, total: 2, hasMore: true });
    expect(newest.body.data.total_count).toBe(2);
    expect(newest.body.data.summary.totalCalls).toBe(2);
    const older = await request(app).get('/calls/history?limit=1&offset=1').set(auth()).expect(200);
    expect(older.body.data.items.map((item: { id: string }) => item.id)).toEqual([first.body.data.id]);
    expect(older.body.data.summary.totalAmountSpent).toBe(2);
    await request(app).get('/calls/history?limit=101').set(auth()).expect(400);
  });

  it('returns all seven real calls through history pages with an account-wide summary', async () => {
    const durations = [47, 60, 61, 96, 332, 20, 87];
    await topUp(20).expect(201);
    const createdIds: string[] = [];
    for (const seconds of durations) {
      const started = await startCall().expect(201);
      createdIds.push(started.body.data.id);
      now += seconds * 1000;
      const ended = await request(app).post(`/calls/${started.body.data.id}/end`).set(auth()).send({}).expect(200);
      expect(ended.body.data.status).toBe('ended');
    }

    const first = await request(app).get('/calls/history?limit=3&offset=0').set(auth()).expect(200);
    expect(first.body.data.items).toHaveLength(3);
    expect(first.body.data.total_count).toBe(7);
    expect(first.body.data.pagination).toMatchObject({ limit: 3, offset: 0, total: 7, hasMore: true });
    expect(first.body.data.items.map((item: { id: string }) => item.id)).toEqual(createdIds.slice(-3).reverse());
    expect(first.body.data.summary).toMatchObject({
      totalCalls: 7, totalDurationSeconds: 703, totalMinutesTalked: 11.72,
      totalAmountSpent: 15, completedCalls: 7,
    });
    expect((db.prepare("SELECT COUNT(*) AS count FROM transactions WHERE kind = 'call_charge'").get() as { count: number }).count).toBe(15);
    expect((db.prepare('SELECT COALESCE(SUM(total_charged), 0) AS charged FROM calls WHERE caller_id = ?').get('caller_seed') as { charged: number }).charged).toBe(15);
    const second = await request(app).get('/calls/history?limit=3&offset=3').set(auth()).expect(200);
    const third = await request(app).get('/calls/history?limit=3&offset=6').set(auth()).expect(200);
    expect(second.body.data.items).toHaveLength(3);
    expect(third.body.data.items).toHaveLength(1);
    expect([...first.body.data.items, ...second.body.data.items, ...third.body.data.items]).toHaveLength(7);
    const summaryEndpoint = await request(app).get('/calls/history/summary').set(auth()).expect(200);
    expect(summaryEndpoint.body.data).toEqual(first.body.data.summary);
  });

  it('settles minutes reached before a manual end between heartbeats', async () => {
    await topUp(2).expect(201);
    const started = await startCall().expect(201);
    now += 61_000;
    const ended = await request(app).post(`/calls/${started.body.data.id}/end`).set(auth()).send({}).expect(200);
    expect(ended.body.data.status).toBe('ended');
    expect(ended.body.data.totalCharged).toBe(2);
    expect(ended.body.data.balance).toBe(0);
    const repeated = await request(app).post(`/calls/${started.body.data.id}/end`).set(auth()).send({}).expect(200);
    expect(repeated.body.data.totalCharged).toBe(2);
    expect((db.prepare("SELECT COUNT(*) count FROM transactions WHERE kind = 'call_charge'").get() as { count: number }).count).toBe(2);
  });

  it('does not allow a different authenticated user to read another caller call', async () => {
    await topUp(2).expect(201);
    const started = await startCall().expect(201);
    const otherToken = 'other-user-session-token';
    db.prepare("INSERT INTO users(id, phone_number, created_at, updated_at, account_status) VALUES (?, ?, ?, ?, 'active')")
      .run('caller_other', '+910000000002', now, now);
    db.prepare('INSERT INTO wallets(user_id, balance, updated_at) VALUES (?, 7, ?)').run('caller_other', now);
    db.prepare('INSERT INTO sessions(token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
      .run(createHash('sha256').update(otherToken).digest('hex'), 'caller_other', now + 60_000, now);
    const otherAuth = { Authorization: `Bearer ${otherToken}` };
    await request(app).get(`/calls/${started.body.data.id}`).set(otherAuth).expect(404);
    const otherHistory = await request(app).get('/calls/history').set(otherAuth).expect(200);
    expect(otherHistory.body.data.items).toHaveLength(0);
    expect(otherHistory.body.data.total_count).toBe(0);
    expect(otherHistory.body.data.summary.totalCalls).toBe(0);
    expect((await request(app).get('/calls/history/summary').set(otherAuth).expect(200)).body.data.totalCalls).toBe(0);
    expect((await request(app).get('/wallet').set(otherAuth).expect(200)).body.data.balance).toBe(7);
  });
});
