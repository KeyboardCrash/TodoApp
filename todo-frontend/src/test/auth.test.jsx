import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { tokenStorage } from '../lib/tokenStorage';
import { alice, createFetchMock, jsonResponse } from './helpers';
import { renderApp } from './renderApp';

vi.mock('../lib/notifications', () => ({
  notifyError: vi.fn(),
  notifySuccess: vi.fn(),
}));

describe('login and registration', () => {
  it('logs in, stores the token, and navigates to the todo list', async () => {
    const user = userEvent.setup();

    const fetchMock = createFetchMock(({ url, method }) => {
      if (url === '/api/auth/login' && method === 'POST') {
        return jsonResponse({ token: 'fresh-token', user: alice });
      }

      if (url === '/api/todos' && method === 'GET') {
        return jsonResponse({ todos: [] });
      }

      throw new Error(`Unhandled request: ${method} ${url}`);
    });

    vi.stubGlobal('fetch', fetchMock);
    renderApp({ route: '/login' });

    await user.type(screen.getByLabelText(/username/i), 'alice');
    await user.type(screen.getByLabelText(/password/i), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    expect(
      await screen.findByRole('heading', { name: /welcome,\s*alice/i }),
    ).toBeInTheDocument();
    expect(tokenStorage.get()).toBe('fresh-token');
  });

  it('shows the API error and keeps the user signed out on bad credentials', async () => {
    const user = userEvent.setup();

    vi.stubGlobal(
      'fetch',
      createFetchMock(() =>
        jsonResponse(
          {
            error: {
              code: 'INVALID_CREDENTIALS',
              message: 'Invalid username or password',
            },
          },
          { status: 401 },
        ),
      ),
    );

    renderApp({ route: '/login' });

    await user.type(screen.getByLabelText(/username/i), 'alice');
    await user.type(screen.getByLabelText(/password/i), 'wrong password');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('Invalid username or password');
    expect(tokenStorage.get()).toBeNull();
  });

  it('validates required login fields before calling the API', async () => {
    const user = userEvent.setup();
    const fetchMock = createFetchMock(() =>
      jsonResponse({}, { status: 500 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderApp({ route: '/login' });
    await user.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByText('Username is required.')).toBeInTheDocument();
    expect(screen.getByText('Password is required.')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('registers a new account and signs the user in', async () => {
    const user = userEvent.setup();
    const bob = { ...alice, username: 'bob' };

    const fetchMock = createFetchMock(({ url, method }) => {
      if (url === '/api/auth/register' && method === 'POST') {
        return jsonResponse({ token: 'bob-token', user: bob }, { status: 201 });
      }

      if (url === '/api/todos' && method === 'GET') {
        return jsonResponse({ todos: [] });
      }

      throw new Error(`Unhandled request: ${method} ${url}`);
    });

    vi.stubGlobal('fetch', fetchMock);
    renderApp({ route: '/register' });

    await user.type(screen.getByLabelText(/^username$/i), 'bob');
    await user.type(screen.getByLabelText(/^password$/i), 'correct horse battery');
    await user.type(
      screen.getByLabelText(/confirm password/i),
      'correct horse battery',
    );
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      await screen.findByRole('heading', { name: /welcome,\s*bob/i }),
    ).toBeInTheDocument();
    expect(tokenStorage.get()).toBe('bob-token');
  });

  it('rejects mismatched registration passwords before calling the API', async () => {
    const user = userEvent.setup();
    const fetchMock = createFetchMock(() =>
      jsonResponse({}, { status: 500 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderApp({ route: '/register' });

    await user.type(screen.getByLabelText(/^username$/i), 'bob');
    await user.type(screen.getByLabelText(/^password$/i), 'correct horse battery');
    await user.type(screen.getByLabelText(/confirm password/i), 'different password');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
