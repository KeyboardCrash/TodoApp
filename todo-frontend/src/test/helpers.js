import { vi } from 'vitest';

export function jsonResponse(body, { status = 200 } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => (body === undefined ? '' : JSON.stringify(body)),
    json: async () => body,
    headers: new Headers({ 'content-type': 'application/json' }),
  };
}

export function emptyResponse(status = 204) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => '',
    json: async () => null,
    headers: new Headers(),
  };
}

export function createFetchMock(handler) {
  return vi.fn(async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    const method = (init.method ?? 'GET').toUpperCase();
    return handler({ url, method, init });
  });
}

export const alice = {
  id: '64b7f9f1f1f1f1f1f1f1f1f1',
  username: 'alice',
  createdAt: '2026-01-01T00:00:00.000Z',
};

export function makeTodo(overrides = {}) {
  return {
    id: '64b7f9f1f1f1f1f1f1f1f1f2',
    title: 'Buy milk',
    completed: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}
