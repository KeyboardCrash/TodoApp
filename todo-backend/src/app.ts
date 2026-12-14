import cors from 'cors';
import express from 'express';
import helmet from 'helmet';

import { config } from './config/env';
import { isDatabaseReady } from './db/connect';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { authRouter } from './routes/auth.routes';
import { todoRouter } from './routes/todo.routes';

export function createApp(): express.Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use(helmet());

  if (config.corsOrigins.length > 0) {
    app.use(
      cors({
        origin: [...config.corsOrigins],
        methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        maxAge: 600,
      }),
    );
  }

  app.use(express.json({ limit: '32kb' }));
  app.use(express.urlencoded({ extended: false, limit: '32kb' }));

  app.get('/api/health', (_req, res) => {
    const databaseReady = isDatabaseReady();
    res.status(databaseReady ? 200 : 503).json({
      status: databaseReady ? 'ok' : 'degraded',
      database: databaseReady ? 'connected' : 'disconnected',
    });
  });

  app.get('/api', (_req, res) => {
    res.json({
      name: 'Todo App API',
      version: '2.0.0',
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/todos', todoRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
