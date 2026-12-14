import { config } from '../config/env';
import { connectToDatabase, disconnectFromDatabase } from '../db/connect';
import {
  migrateLegacyTodos,
  migrateLegacyUsers,
} from '../services/migration.service';

async function migrate(): Promise<void> {
  await connectToDatabase(config.mongoUri);

  try {
    const todos = await migrateLegacyTodos();
    console.log(
      `Todo migration complete: matched ${todos.matchedCount}, modified ${todos.modifiedCount}.`,
    );

    const users = await migrateLegacyUsers();
    console.log(
      `User timestamp backfill complete: matched ${users.matchedCount}, modified ${users.modifiedCount}.`,
    );
  } finally {
    await disconnectFromDatabase();
  }
}

migrate().catch((error) => {
  console.error('Todo migration failed:', error);
  process.exit(1);
});
