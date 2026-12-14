import { Todo } from '../models/Todo';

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
