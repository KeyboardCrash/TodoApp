import type { Server } from 'node:http';

import { createApp } from './app';
import { config } from './config/env';
import { connectToDatabase, disconnectFromDatabase } from './db/connect';

async function start(): Promise<void> {
  await connectToDatabase(config.mongoUri);

  const app = createApp();
  const server: Server = app.listen(config.port, () => {
    console.log(`Todo App API listening on port ${config.port}`);
  });

  let shuttingDown = false;

  async function shutdown(signal: string): Promise<void> {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    console.log(`Received ${signal}, shutting down gracefully...`);

    const forceExitTimer = setTimeout(() => {
      console.error('Graceful shutdown timed out; forcing exit.');
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref();

    server.close(async (error) => {
      if (error) {
        console.error('Error while closing the HTTP server:', error);
      }

      try {
        await disconnectFromDatabase();
      } catch (disconnectError) {
        console.error('Error while disconnecting from MongoDB:', disconnectError);
      }

      clearTimeout(forceExitTimer);
      process.exit(error ? 1 : 0);
    });
  }

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

start().catch((error) => {
  console.error('Failed to start Todo App API:', error);
  process.exit(1);
});
