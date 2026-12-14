import { z } from 'zod';

const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Username must be at least 3 characters')
  .max(32, 'Username must be at most 32 characters')
  .regex(
    /^[a-zA-Z0-9_.-]+$/,
    'Username may only contain letters, numbers, dots, underscores, and hyphens',
  );

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters');

// Login accepts older accounts created before the stricter registration rules,
// but still caps the length at bcrypt's 72-byte limit.
const loginPasswordSchema = z
  .string()
  .min(1, 'Password is required')
  .max(72, 'Password must be at most 72 characters');

const loginUsernameSchema = z
  .string()
  .trim()
  .min(1, 'Username is required')
  .max(100, 'Username must be at most 100 characters');

export const registerSchema = z.strictObject({
  username: usernameSchema,
  password: passwordSchema,
});

export const loginSchema = z.strictObject({
  username: loginUsernameSchema,
  password: loginPasswordSchema,
});

export const createTodoSchema = z.strictObject({
  title: z
    .string()
    .trim()
    .min(1, 'Todo title cannot be empty')
    .max(200, 'Todo title must be at most 200 characters'),
  completed: z.boolean().optional(),
});

export const updateTodoSchema = z
  .strictObject({
    title: z
      .string()
      .trim()
      .min(1, 'Todo title cannot be empty')
      .max(200, 'Todo title must be at most 200 characters')
      .optional(),
    completed: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field must be provided',
  });

export const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, 'Invalid id');

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateTodoInput = z.infer<typeof createTodoSchema>;
export type UpdateTodoInput = z.infer<typeof updateTodoSchema>;
