import { Router } from 'express';

import {
  create,
  get,
  list,
  remove,
  removeAll,
  update,
} from '../controllers/todo.controller';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { createTodoSchema, updateTodoSchema } from '../validation/schemas';

export const todoRouter = Router();

todoRouter.use(requireAuth);

todoRouter.get('/', list);
todoRouter.post('/', validateBody(createTodoSchema), create);
todoRouter.delete('/', removeAll);

todoRouter.get('/:id', get);
todoRouter.patch('/:id', validateBody(updateTodoSchema), update);
todoRouter.delete('/:id', remove);
