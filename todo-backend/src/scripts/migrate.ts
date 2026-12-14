import { config } from '../config/env';
import { connectToDatabase, disconnectFromDatabase } from '../db/connect';
import { migrateLegacyTodos } from '../services/migration.service';

async function migrate(): Promise<void> {
  await connectToDatabase(config.mongoUri);

  try {
    const result = await migrateLegacyTodos();
    console.log(
      `Todo migration complete: matched ${result.matchedCount}, modified ${result.modifiedCount}.`,
    );
  } finally {
    await disconnectFromDatabase();
  }
}

migrate().catch((error) => {
  console.error('Todo migration failed:', error);
  process.exit(1);
});
