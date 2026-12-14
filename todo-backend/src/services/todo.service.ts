import type { Types } from 'mongoose';

import { Todo, type TodoDocument } from '../models/Todo';
import type { TodoDto } from '../types';
import { AppError } from '../utils/errors';
import type { CreateTodoInput, UpdateTodoInput } from '../validation/schemas';

type TodoRecord = TodoDocument & { _id: Types.ObjectId };

function toTodoDto(todo: {
  _id: unknown;
  title: string;
  completed: boolean;
  createdAt: Date;
  updatedAt: Date;
}): TodoDto {
  return {
    id: String(todo._id),
    title: todo.title,
    completed: todo.completed,
    createdAt: todo.createdAt.toISOString(),
    updatedAt: todo.updatedAt.toISOString(),
  };
}

export async function listTodos(userId: string): Promise<TodoDto[]> {
  const todos = await Todo.find({ userId })
    .sort({ createdAt: -1, _id: -1 })
    .lean()
    .exec();

  return todos.map(toTodoDto);
}

export async function getTodo(userId: string, todoId: string): Promise<TodoDto> {
  const todo = await Todo.findOne({ _id: todoId, userId }).lean().exec();

  if (!todo) {
    throw new AppError(404, 'TODO_NOT_FOUND', 'Todo not found');
  }

  return toTodoDto(todo);
}

export async function createTodo(
  userId: string,
  input: CreateTodoInput,
): Promise<TodoDto> {
  const todo = await Todo.create({
    userId,
    title: input.title,
    completed: input.completed ?? false,
  });

  return toTodoDto(todo);
}

export async function updateTodo(
  userId: string,
  todoId: string,
  input: UpdateTodoInput,
): Promise<TodoDto> {
  const updates: Partial<Pick<TodoRecord, 'title' | 'completed'>> = {};

  if (input.title !== undefined) {
    updates.title = input.title;
  }

  if (input.completed !== undefined) {
    updates.completed = input.completed;
  }

  const todo = await Todo.findOneAndUpdate(
    { _id: todoId, userId },
    { $set: updates },
    { returnDocument: 'after', runValidators: true },
  )
    .lean()
    .exec();

  if (!todo) {
    throw new AppError(404, 'TODO_NOT_FOUND', 'Todo not found');
  }

  return toTodoDto(todo);
}

export async function deleteTodo(userId: string, todoId: string): Promise<void> {
  const todo = await Todo.findOneAndDelete({ _id: todoId, userId }).exec();

  if (!todo) {
    throw new AppError(404, 'TODO_NOT_FOUND', 'Todo not found');
  }
}

export async function deleteAllTodos(userId: string): Promise<number> {
  const result = await Todo.deleteMany({ userId }).exec();
  return result.deletedCount;
}
