import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError, api, setUnauthorizedHandler } from '../lib/api';
import { tokenStorage } from '../lib/tokenStorage';
import { createFetchMock, emptyResponse, jsonResponse } from './helpers';

describe('api client', () => {
  beforeEach(() => {
    tokenStorage.clear();
    setUnauthorizedHandler(null);
  });

  it('sends the stored token as a Bearer authorization header', async () => {
    tokenStorage.set('token-123');
    const fetchMock = createFetchMock(() => jsonResponse({ todos: [] }));
    vi.stubGlobal('fetch', fetchMock);

    await api.get('/todos');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/todos',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Authorization: 'Bearer token-123',
        }),
      }),
    );
  });

  it('does not send authorization for public requests', async () => {
    tokenStorage.set('token-123');
    const fetchMock = createFetchMock(() => jsonResponse({ token: 'abc' }));
    vi.stubGlobal('fetch', fetchMock);

    await api.post('/auth/login', { username: 'alice' }, { auth: false });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({
        headers: expect.not.objectContaining({
          Authorization: expect.any(String),
        }),
      }),
    );
  });

  it('returns parsed JSON and handles empty 204 responses', async () => {
    const fetchMock = createFetchMock(({ method }) =>
      method === 'DELETE' ? emptyResponse() : jsonResponse({ todos: [] }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.get('/todos')).resolves.toEqual({ todos: [] });
    await expect(api.delete('/todos/1')).resolves.toBeNull();
  });

  it('throws an ApiError with the server message and code', async () => {
    const fetchMock = createFetchMock(() =>
      jsonResponse(
        { error: { code: 'VALIDATION_ERROR', message: 'Invalid data' } },
        { status: 400 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const error = await api.post('/todos', {}).catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      message: 'Invalid data',
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  });

  it('notifies the unauthorized handler for authenticated 401 responses', async () => {
    tokenStorage.set('expired-token');
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    const fetchMock = createFetchMock(() =>
      jsonResponse(
        { error: { code: 'INVALID_TOKEN', message: 'Session expired' } },
        { status: 401 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.get('/todos')).rejects.toThrow('Session expired');
    expect(handler).toHaveBeenCalledOnce();
  });

  it('does not treat a failed login as an expired session', async () => {
    tokenStorage.set('old-token');
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    const fetchMock = createFetchMock(() =>
      jsonResponse(
        { error: { code: 'INVALID_CREDENTIALS', message: 'Bad login' } },
        { status: 401 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      api.post('/auth/login', { username: 'alice' }, { auth: false }),
    ).rejects.toThrow('Bad login');
    expect(handler).not.toHaveBeenCalled();
  });

  it('turns network failures into a useful ApiError', async () => {
    const fetchMock = createFetchMock(() => {
      throw new TypeError('Failed to fetch');
    });
    vi.stubGlobal('fetch', fetchMock);

    const error = await api.get('/todos').catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });
});
