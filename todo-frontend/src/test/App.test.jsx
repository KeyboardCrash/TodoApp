import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { tokenStorage } from '../lib/tokenStorage';
import { alice, createFetchMock, jsonResponse, makeTodo } from './helpers';
import { renderApp } from './renderApp';

vi.mock('../lib/notifications', () => ({
  notifyError: vi.fn(),
  notifySuccess: vi.fn(),
}));

describe('app routing and session handling', () => {
  beforeEach(() => {
    tokenStorage.clear();
  });

  it('redirects signed-out visitors to the login page', async () => {
    renderApp({ route: '/' });

    expect(
      await screen.findByRole('heading', { name: /welcome back/i }),
    ).toBeInTheDocument();
  });

  it('restores a valid session and loads the signed-in user’s todos', async () => {
    tokenStorage.set('valid-token');

    const fetchMock = createFetchMock(({ url, method }) => {
      if (url === '/api/auth/me') {
        return jsonResponse({ user: alice });
      }

      if (url === '/api/todos' && method === 'GET') {
        return jsonResponse({ todos: [makeTodo()] });
      }

      throw new Error(`Unhandled request: ${method} ${url}`);
    });

    vi.stubGlobal('fetch', fetchMock);
    renderApp({ route: '/' });

    expect(
      await screen.findByRole('heading', { name: /welcome,\s*alice/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Buy milk')).toBeInTheDocument();
  });

  it('clears a stored token that the API rejects', async () => {
    tokenStorage.set('expired-token');

    vi.stubGlobal(
      'fetch',
      createFetchMock(() =>
        jsonResponse(
          { error: { code: 'INVALID_TOKEN', message: 'Session expired' } },
          { status: 401 },
        ),
      ),
    );

    renderApp({ route: '/' });

    expect(
      await screen.findByRole('heading', { name: /welcome back/i }),
    ).toBeInTheDocument();
    await waitFor(() => expect(tokenStorage.get()).toBeNull());
  });

  it('renders the registration page', async () => {
    renderApp({ route: '/register' });

    expect(
      await screen.findByRole('heading', { name: /create an account/i }),
    ).toBeInTheDocument();
  });

  it('renders a not-found page for unknown routes', async () => {
    renderApp({ route: '/does-not-exist' });

    expect(
      await screen.findByRole('heading', { name: /page not found/i }),
    ).toBeInTheDocument();
  });
});
