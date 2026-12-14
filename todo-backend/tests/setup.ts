process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  'todoapp-test-secret-that-is-long-enough-for-validation';
process.env.TODO_MONGO_URI =
  process.env.TEST_MONGO_URI ?? 'mongodb://127.0.0.1:27017/todoapp-test';
process.env.BCRYPT_ROUNDS = '4';
