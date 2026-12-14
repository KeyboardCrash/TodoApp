import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../src/app';
import { connectToDatabase, disconnectFromDatabase } from '../src/db/connect';
import { Todo } from '../src/models/Todo';
import { User } from '../src/models/User';

const app = createApp();

async function register(username: string): Promise<string> {
  const response = await request(app)
    .post('/api/auth/register')
    .send({ username, password: 'correct horse battery' });

  expect(response.status).toBe(201);
  return response.body.token as string;
}

function auth(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

describe('todos API', () => {
  let aliceToken: string;
  let bobToken: string;

  beforeAll(async () => {
    await connectToDatabase(process.env.TODO_MONGO_URI as string);
  });

  afterAll(async () => {
    await disconnectFromDatabase();
  });

  beforeEach(async () => {
    await Promise.all([User.deleteMany({}), Todo.deleteMany({})]);
    aliceToken = await register('alice');
    bobToken = await register('bob');
  });

  it('requires authentication for every todo route', async () => {
    const requests = [
      request(app).get('/api/todos'),
      request(app).post('/api/todos').send({ title: 'Test' }),
      request(app).delete('/api/todos'),
      request(app).get('/api/todos/000000000000000000000000'),
      request(app)
        .patch('/api/todos/000000000000000000000000')
        .send({ title: 'Test' }),
      request(app).delete('/api/todos/000000000000000000000000'),
    ];

    const responses = await Promise.all(requests);

    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    }
  });

  it('creates a todo and trims the title', async () => {
    const response = await request(app)
      .post('/api/todos')
      .set(auth(aliceToken))
      .send({ title: '  Buy milk  ' });

    expect(response.status).toBe(201);
    expect(response.body.todo).toMatchObject({
      title: 'Buy milk',
      completed: false,
    });
    expect(response.body.todo.id).toEqual(expect.any(String));
    expect(response.body.todo.createdAt).toEqual(expect.any(String));
  });

  it('lists only the current user’s todos, newest first', async () => {
    await request(app)
      .post('/api/todos')
      .set(auth(aliceToken))
      .send({ title: 'Alice first' });
    await request(app)
      .post('/api/todos')
      .set(auth(aliceToken))
      .send({ title: 'Alice second' });
    await request(app)
      .post('/api/todos')
      .set(auth(bobToken))
      .send({ title: 'Bob only' });

    const aliceResponse = await request(app)
      .get('/api/todos')
      .set(auth(aliceToken));
    const bobResponse = await request(app).get('/api/todos').set(auth(bobToken));

    expect(aliceResponse.status).toBe(200);
    expect(aliceResponse.body.todos.map((todo: { title: string }) => todo.title)).toEqual([
      'Alice second',
      'Alice first',
    ]);
    expect(bobResponse.body.todos.map((todo: { title: string }) => todo.title)).toEqual([
      'Bob only',
    ]);
  });

  it('prevents one user from reading, updating, or deleting another user’s todo', async () => {
    const created = await request(app)
      .post('/api/todos')
      .set(auth(aliceToken))
      .send({ title: 'Alice private todo' });

    const todoId = created.body.todo.id as string;

    const getResponse = await request(app)
      .get(`/api/todos/${todoId}`)
      .set(auth(bobToken));
    const patchResponse = await request(app)
      .patch(`/api/todos/${todoId}`)
      .set(auth(bobToken))
      .send({ completed: true });
    const deleteResponse = await request(app)
      .delete(`/api/todos/${todoId}`)
      .set(auth(bobToken));

    expect(getResponse.status).toBe(404);
    expect(patchResponse.status).toBe(404);
    expect(deleteResponse.status).toBe(404);

    const aliceTodo = await request(app)
      .get(`/api/todos/${todoId}`)
      .set(auth(aliceToken));

    expect(aliceTodo.status).toBe(200);
    expect(aliceTodo.body.todo.completed).toBe(false);
  });

  it('updates only the supplied fields', async () => {
    const created = await request(app)
      .post('/api/todos')
      .set(auth(aliceToken))
      .send({ title: 'Draft' });
    const todoId = created.body.todo.id as string;

    const toggled = await request(app)
      .patch(`/api/todos/${todoId}`)
      .set(auth(aliceToken))
      .send({ completed: true });

    expect(toggled.status).toBe(200);
    expect(toggled.body.todo).toMatchObject({
      id: todoId,
      title: 'Draft',
      completed: true,
    });

    const renamed = await request(app)
      .patch(`/api/todos/${todoId}`)
      .set(auth(aliceToken))
      .send({ title: '  Final title  ' });

    expect(renamed.status).toBe(200);
    expect(renamed.body.todo).toMatchObject({
      title: 'Final title',
      completed: true,
    });
  });

  it('deletes a single todo', async () => {
    const created = await request(app)
      .post('/api/todos')
      .set(auth(aliceToken))
      .send({ title: 'Temporary' });
    const todoId = created.body.todo.id as string;

    const deleted = await request(app)
      .delete(`/api/todos/${todoId}`)
      .set(auth(aliceToken));

    expect(deleted.status).toBe(204);

    const fetched = await request(app)
      .get(`/api/todos/${todoId}`)
      .set(auth(aliceToken));

    expect(fetched.status).toBe(404);
  });

  it('deletes all todos for only the current user', async () => {
    await request(app)
      .post('/api/todos')
      .set(auth(aliceToken))
      .send({ title: 'Alice 1' });
    await request(app)
      .post('/api/todos')
      .set(auth(aliceToken))
      .send({ title: 'Alice 2' });
    await request(app)
      .post('/api/todos')
      .set(auth(bobToken))
      .send({ title: 'Bob 1' });

    const deleted = await request(app)
      .delete('/api/todos')
      .set(auth(aliceToken));

    expect(deleted.status).toBe(200);
    expect(deleted.body.deletedCount).toBe(2);

    const bobResponse = await request(app).get('/api/todos').set(auth(bobToken));
    expect(bobResponse.body.todos).toHaveLength(1);
  });

  it.each([
    [{ title: '' }],
    [{ title: '   ' }],
    [{ title: 'x'.repeat(201) }],
    [{}],
    [{ title: 'Valid', extra: true }],
    [{ title: 42 }],
  ])('rejects invalid create payloads: %j', async (body) => {
    const response = await request(app)
      .post('/api/todos')
      .set(auth(aliceToken))
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects an empty update payload', async () => {
    const created = await request(app)
      .post('/api/todos')
      .set(auth(aliceToken))
      .send({ title: 'Draft' });

    const response = await request(app)
      .patch(`/api/todos/${created.body.todo.id}`)
      .set(auth(aliceToken))
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects malformed todo ids without throwing a server error', async () => {
    const response = await request(app)
      .get('/api/todos/not-an-object-id')
      .set(auth(aliceToken));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_ID');
  });

  it('rejects oversized request bodies with 413 instead of 500', async () => {
    const response = await request(app)
      .post('/api/todos')
      .set(auth(aliceToken))
      .send({ title: 'x'.repeat(40 * 1024) });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('reports API and health status', async () => {
    const info = await request(app).get('/api');
    const health = await request(app).get('/api/health');

    expect(info.status).toBe(200);
    expect(info.body).toMatchObject({ name: 'Todo App API' });
    expect(health.status).toBe(200);
    expect(health.body).toMatchObject({
      status: 'ok',
      database: 'connected',
    });
  });
});
