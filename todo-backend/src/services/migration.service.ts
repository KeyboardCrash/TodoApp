import { Todo } from '../models/Todo';
import { User } from '../models/User';

export interface MigrationResult {
  matchedCount: number;
  modifiedCount: number;
}

/**
 * Converts documents created by TodoApp 1.x from the nested
 * `payload: { todo, checked }` shape to the flat `title` / `completed` shape.
 *
 * Idempotent: documents without a `payload` field are skipped.
 */
export async function migrateLegacyTodos(): Promise<MigrationResult> {
  const result = await Todo.collection.updateMany({ payload: { $exists: true } }, [
    {
      $set: {
        title: {
          $trim: {
            input: {
              $ifNull: ['$payload.todo', 'Untitled todo'],
            },
          },
        },
        completed: { $ifNull: ['$payload.checked', false] },
        createdAt: { $ifNull: ['$createdAt', '$$NOW'] },
        updatedAt: { $ifNull: ['$updatedAt', '$$NOW'] },
      },
    },
    { $unset: 'payload' },
  ]);

  return {
    matchedCount: result.matchedCount,
    modifiedCount: result.modifiedCount,
  };
}

/**
 * Backfills timestamps on users created by TodoApp 1.x, whose schema did not
 * enable Mongoose timestamps. Credentials and bcrypt hashes are untouched.
 * The ObjectId timestamp is a much better approximation than "now".
 *
 * Idempotent: users that already have both timestamps are skipped.
 */
export async function migrateLegacyUsers(): Promise<MigrationResult> {
  const result = await User.collection.updateMany(
    {
      $or: [
        { createdAt: { $exists: false } },
        { createdAt: null },
        { updatedAt: { $exists: false } },
        { updatedAt: null },
      ],
    },
    [
      {
        $set: {
          createdAt: { $ifNull: ['$createdAt', { $toDate: '$_id' }] },
          updatedAt: { $ifNull: ['$updatedAt', { $toDate: '$_id' }] },
        },
      },
    ],
  );

  return {
    matchedCount: result.matchedCount,
    modifiedCount: result.modifiedCount,
  };
}
