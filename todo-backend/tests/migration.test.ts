import { Types } from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { connectToDatabase, disconnectFromDatabase } from '../src/db/connect';
import { Todo } from '../src/models/Todo';
import { User } from '../src/models/User';
import {
  migrateLegacyTodos,
  migrateLegacyUsers,
} from '../src/services/migration.service';

describe('legacy todo migration', () => {
  beforeAll(async () => {
    await connectToDatabase(process.env.TODO_MONGO_URI as string);
  });

  afterAll(async () => {
    await disconnectFromDatabase();
  });

  beforeEach(async () => {
    await Promise.all([Todo.deleteMany({}), User.deleteMany({})]);
  });

  it('converts payload documents to title/completed and removes payload', async () => {
    const userId = new Types.ObjectId();
    const { insertedIds } = await Todo.collection.insertMany([
      {
        userId,
        payload: { todo: '  Legacy one  ', checked: true },
      },
      {
        userId,
        payload: { todo: 'Legacy two', checked: false },
      },
    ]);

    const result = await migrateLegacyTodos();

    expect(result).toEqual({ matchedCount: 2, modifiedCount: 2 });

    const migrated = await Todo.findById(insertedIds[0]).lean().exec();
    expect(migrated).toMatchObject({
      title: 'Legacy one',
      completed: true,
    });
    expect(migrated).not.toHaveProperty('payload');
    expect(migrated?.createdAt).toBeInstanceOf(Date);
    expect(migrated?.updatedAt).toBeInstanceOf(Date);
  });

  it('is idempotent and leaves already-migrated documents alone', async () => {
    const userId = new Types.ObjectId();
    await Todo.create({ userId, title: 'Already modern', completed: false });
    await Todo.collection.insertOne({
      userId,
      payload: { todo: 'Legacy', checked: false },
    });

    const firstRun = await migrateLegacyTodos();
    const secondRun = await migrateLegacyTodos();

    expect(firstRun.matchedCount).toBe(1);
    expect(secondRun).toEqual({ matchedCount: 0, modifiedCount: 0 });

    const todos = await Todo.find({ userId }).lean().exec();
    expect(todos).toHaveLength(2);
    expect(todos.map((todo) => todo.title)).toEqual(
      expect.arrayContaining(['Already modern', 'Legacy']),
    );
  });

  it('backfills missing user timestamps from the ObjectId and is idempotent', async () => {
    const { insertedId } = await User.collection.insertOne({
      username: 'legacy-user',
      password: 'legacy-hash',
    });

    const firstRun = await migrateLegacyUsers();
    expect(firstRun).toEqual({ matchedCount: 1, modifiedCount: 1 });

    const user = await User.findById(insertedId).lean().exec();
    const expected = insertedId.getTimestamp();
    expect(user?.createdAt).toEqual(expected);
    expect(user?.updatedAt).toEqual(expected);

    const secondRun = await migrateLegacyUsers();
    expect(secondRun).toEqual({ matchedCount: 0, modifiedCount: 0 });
  });
});
