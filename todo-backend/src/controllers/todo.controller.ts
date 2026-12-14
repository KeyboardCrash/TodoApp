import type { Request, Response } from 'express';

import { getAuthUser } from '../middleware/auth';
import {
  createTodo,
  deleteAllTodos,
  deleteTodo,
  getTodo,
  listTodos,
  updateTodo,
} from '../services/todo.service';
import { AppError } from '../utils/errors';
import {
  objectIdSchema,
  type CreateTodoInput,
  type UpdateTodoInput,
} from '../validation/schemas';

function parseTodoId(req: Request): string {
  const result = objectIdSchema.safeParse(req.params.id);

  if (!result.success) {
    throw new AppError(400, 'INVALID_ID', 'The provided todo id is invalid');
  }

  return result.data;
}

export async function list(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const todos = await listTodos(user.id);
  res.json({ todos });
}

export async function get(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const todo = await getTodo(user.id, parseTodoId(req));
  res.json({ todo });
}

export async function create(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const todo = await createTodo(user.id, req.body as CreateTodoInput);
  res.status(201).json({ todo });
}

export async function update(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const todo = await updateTodo(
    user.id,
    parseTodoId(req),
    req.body as UpdateTodoInput,
  );
  res.json({ todo });
}

export async function remove(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  await deleteTodo(user.id, parseTodoId(req));
  res.status(204).send();
}

export async function removeAll(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const deletedCount = await deleteAllTodos(user.id);
  res.json({ deletedCount });
}
