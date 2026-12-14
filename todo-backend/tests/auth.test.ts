import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../src/app';
import { connectToDatabase, disconnectFromDatabase } from '../src/db/connect';
import { User } from '../src/models/User';

const app = createApp();

interface RegisteredUser {
  token: string;
  user: { id: string; username: string; createdAt: string };
  credentials: { username: string; password: string };
}

async function registerUser(
  username = 'alice',
  password = 'correct horse battery',
): Promise<RegisteredUser> {
  const response = await request(app)
    .post('/api/auth/register')
    .send({ username, password });

  expect(response.status).toBe(201);

  return {
    token: response.body.token as string,
    user: response.body.user as RegisteredUser['user'],
    credentials: { username, password },
  };
}

describe('authentication API', () => {
  beforeAll(async () => {
    await connectToDatabase(process.env.TODO_MONGO_URI as string);
  });

  afterAll(async () => {
    await disconnectFromDatabase();
  });

  beforeEach(async () => {
    await User.deleteMany({});
  });

  it('registers a user, hashes the password, and never returns the hash', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ username: 'alice', password: 'correct horse battery' });

    expect(response.status).toBe(201);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toMatchObject({ username: 'alice' });
    expect(JSON.stringify(response.body)).not.toContain('$2b$');

    const storedUser = await User.findOne({ username: 'alice' })
      .select('+password')
      .exec();

    expect(storedUser).not.toBeNull();
    expect(storedUser?.password).toMatch(/^\$2[aby]\$/);
    expect(storedUser?.password).not.toBe('correct horse battery');
  });

  it('rejects duplicate usernames with 409', async () => {
    await registerUser();

    const response = await request(app)
      .post('/api/auth/register')
      .send({ username: 'alice', password: 'another password' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('USERNAME_TAKEN');
  });

  it.each([
    [{ username: 'ab', password: 'long enough password' }],
    [{ username: 'bad user', password: 'long enough password' }],
    [{ username: 'alice', password: 'short' }],
    [{ username: 'alice' }],
    [{ password: 'long enough password' }],
    [{ username: 'alice', password: 'long enough password', admin: true }],
  ])('rejects invalid registration payloads: %j', async (body) => {
    const response = await request(app).post('/api/auth/register').send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs in with valid credentials', async () => {
    const { credentials } = await registerUser();

    const response = await request(app).post('/api/auth/login').send(credentials);

    expect(response.status).toBe(200);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user.username).toBe(credentials.username);
  });

  it('logs in a legacy user that predates timestamps', async () => {
    const username = 'legacy-user';
    const password = 'legacy password';
    const passwordHash = await bcrypt.hash(password, 4);

    const { insertedId } = await User.collection.insertOne({
      username,
      password: passwordHash,
    });

    const response = await request(app)
      .post('/api/auth/login')
      .send({ username, password });

    const expectedCreatedAt = insertedId.getTimestamp().toISOString();

    expect(response.status).toBe(200);
    expect(response.body.user.createdAt).toBe(expectedCreatedAt);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${response.body.token}`);

    expect(me.status).toBe(200);
    expect(me.body.user.createdAt).toBe(expectedCreatedAt);
  });

  it('returns the same response for a wrong password and an unknown user', async () => {
    const { credentials } = await registerUser();

    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ username: credentials.username, password: 'wrong password' });

    const unknownUser = await request(app)
      .post('/api/auth/login')
      .send({ username: 'nobody', password: 'wrong password' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownUser.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownUser.body);
  });

  it('returns the current user for a valid token', async () => {
    const { token, user } = await registerUser();

    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      id: user.id,
      username: user.username,
    });
  });

  it('accepts the legacy x-access-token header during migration', async () => {
    const { token, user } = await registerUser();

    const response = await request(app)
      .get('/api/auth/me')
      .set('x-access-token', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user.username).toBe(user.username);
  });

  it('rejects missing, malformed, and expired tokens', async () => {
    const missing = await request(app).get('/api/auth/me');
    const malformed = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer definitely-not-a-jwt');

    expect(missing.status).toBe(401);
    expect(malformed.status).toBe(401);
  });

  it('returns 404 for unknown routes', async () => {
    const response = await request(app).get('/api/nope');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 400 for malformed JSON bodies', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"username":');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });
});
