import bcrypt from 'bcrypt';
import { model, Schema } from 'mongoose';

import { config } from '../config/env';

export interface UserDocument {
  username: string;
  password: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 32,
      index: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
  },
  { timestamps: true },
);

// Hash the password whenever it is set/changed. The hook deliberately has no
// `next` callback: Mongoose 9 no longer supports callback-style middleware.
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) {
    return;
  }

  this.password = await bcrypt.hash(this.password, config.bcryptRounds);
});

export const User = model<UserDocument>('User', userSchema);
