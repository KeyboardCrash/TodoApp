const TOKEN_KEY = 'todoapp.token';

let memoryToken = null;

function getStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const tokenStorage = {
  get() {
    try {
      const stored = getStorage()?.getItem(TOKEN_KEY) ?? null;

      if (stored) {
        memoryToken = stored;
      }

      return stored ?? memoryToken;
    } catch {
      return memoryToken;
    }
  },
  set(token) {
    memoryToken = token;

    try {
      getStorage()?.setItem(TOKEN_KEY, token);
    } catch {
      // Storage may be unavailable (private mode, quota). Keep the token in
      // memory so the current tab still works.
    }
  },
  clear() {
    memoryToken = null;

    try {
      getStorage()?.removeItem(TOKEN_KEY);
    } catch {
      // Nothing to clean up if storage is unavailable.
    }
  },
};

export { TOKEN_KEY };
