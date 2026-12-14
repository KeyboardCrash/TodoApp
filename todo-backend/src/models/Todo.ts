import { model, Schema, Types } from 'mongoose';

export interface TodoDocument {
  userId: Types.ObjectId;
  title: string;
  completed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const todoSchema = new Schema<TodoDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 200,
    },
    completed: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  { timestamps: true },
);

// Every list query is scoped to one user and ordered by newest first.
todoSchema.index({ userId: 1, createdAt: -1 });

export const Todo = model<TodoDocument>('Todo', todoSchema);
