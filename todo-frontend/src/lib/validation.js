export const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]+$/;

export function validateRegistration({ username, password, confirmPassword }) {
  const errors = {};
  const trimmedUsername = username.trim();

  if (trimmedUsername.length < 3 || trimmedUsername.length > 32) {
    errors.username = 'Username must be between 3 and 32 characters.';
  } else if (!USERNAME_PATTERN.test(trimmedUsername)) {
    errors.username =
      'Username may only contain letters, numbers, dots, underscores, and hyphens.';
  }

  if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  } else if (password.length > 72) {
    errors.password = 'Password must be at most 72 characters.';
  }

  if (confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}

export function validateLogin({ username, password }) {
  const errors = {};

  if (!username.trim()) {
    errors.username = 'Username is required.';
  }

  if (!password) {
    errors.password = 'Password is required.';
  }

  return errors;
}

export function validateTodoTitle(title) {
  const trimmed = title.trim();

  if (!trimmed) {
    return 'Todo text cannot be empty.';
  }

  if (trimmed.length > 200) {
    return 'Todo text must be at most 200 characters.';
  }

  return null;
}
