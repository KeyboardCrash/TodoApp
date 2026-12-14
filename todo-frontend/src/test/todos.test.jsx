import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { tokenStorage } from '../lib/tokenStorage';
import {
  alice,
  createFetchMock,
  emptyResponse,
  jsonResponse,
  makeTodo,
} from './helpers';
import { renderApp } from './renderApp';

vi.mock('../lib/notifications', () => ({
  notifyError: vi.fn(),
  notifySuccess: vi.fn(),
}));

function signedInHandler(overrides = {}) {
  return ({ url, method, init }) => {
    const key = `${method} ${url}`;

    if (key in overrides) {
      return overrides[key](init);
    }

    if (url === '/api/auth/me') {
      return jsonResponse({ user: alice });
    }

    if (url === '/api/todos' && method === 'GET') {
      return jsonResponse({ todos: [makeTodo()] });
    }

    throw new Error(`Unhandled request: ${key}`);
  };
}

async function renderSignedIn(overrides) {
  tokenStorage.set('valid-token');
  vi.stubGlobal('fetch', createFetchMock(signedInHandler(overrides)));
  renderApp({ route: '/' });

  await screen.findByRole('heading', { name: /welcome,\s*alice/i });
  await screen.findByText('Buy milk');
}

describe('todo list', () => {
  beforeEach(() => {
    tokenStorage.clear();
  });

  it('creates a todo and prepends it to the list', async () => {
    const user = userEvent.setup();
    const created = makeTodo({
      id: '64b7f9f1f1f1f1f1f1f1f1f3',
      title: 'Walk the dog',
      createdAt: '2026-02-01T00:00:00.000Z',
    });

    await renderSignedIn({
      'POST /api/todos': () => jsonResponse({ todo: created }, { status: 201 }),
    });

    const input = screen.getByRole('textbox', { name: /new todo/i });
    await user.type(input, 'Walk the dog');
    await user.click(screen.getByRole('button', { name: /add todo/i }));

    expect(await screen.findByText('Walk the dog')).toBeInTheDocument();
    expect(input).toHaveValue('');
  });

  it('toggles a todo through an optimistic update', async () => {
    const user = userEvent.setup();
    const completedTodo = makeTodo({ completed: true });

    await renderSignedIn({
      'PATCH /api/todos/64b7f9f1f1f1f1f1f1f1f1f2': () =>
        jsonResponse({ todo: completedTodo }),
    });

    const checkbox = screen.getByRole('checkbox', {
      name: /mark "buy milk" as complete/i,
    });
    expect(checkbox).not.toBeChecked();

    await user.click(checkbox);

    await waitFor(() => expect(checkbox).toBeChecked());
    expect(
      screen.getByRole('checkbox', { name: /as not complete/i }),
    ).toBeInTheDocument();
  });

  it('edits a todo title', async () => {
    const user = userEvent.setup();
    const renamed = makeTodo({ title: 'Buy oat milk' });

    await renderSignedIn({
      'PATCH /api/todos/64b7f9f1f1f1f1f1f1f1f1f2': () =>
        jsonResponse({ todo: renamed }),
    });

    await user.click(
      screen.getByRole('button', { name: /edit "buy milk"/i }),
    );

    const editor = screen.getByRole('textbox', { name: /edit "buy milk"/i });
    await user.clear(editor);
    await user.type(editor, 'Buy oat milk');
    await user.click(screen.getByRole('button', { name: /^save$/i }));

    expect(await screen.findByText('Buy oat milk')).toBeInTheDocument();
    expect(screen.queryByText('Buy milk')).not.toBeInTheDocument();
  });

  it('deletes a todo', async () => {
    const user = userEvent.setup();

    await renderSignedIn({
      'DELETE /api/todos/64b7f9f1f1f1f1f1f1f1f1f2': () => emptyResponse(),
    });

    await user.click(
      screen.getByRole('button', { name: /delete "buy milk"/i }),
    );

    await waitFor(() =>
      expect(screen.queryByText('Buy milk')).not.toBeInTheDocument(),
    );
    expect(
      screen.getByText(/nothing here yet/i),
    ).toBeInTheDocument();
  });

  it('rolls back an optimistic toggle when the API fails', async () => {
    const user = userEvent.setup();

    await renderSignedIn({
      'PATCH /api/todos/64b7f9f1f1f1f1f1f1f1f1f2': () =>
        jsonResponse(
          { error: { code: 'INTERNAL_ERROR', message: 'Update failed' } },
          { status: 500 },
        ),
    });

    const checkbox = screen.getByRole('checkbox', {
      name: /mark "buy milk" as complete/i,
    });
    await user.click(checkbox);

    await waitFor(() => expect(checkbox).not.toBeChecked());
  });

  it('restores a todo when the delete request fails', async () => {
    const user = userEvent.setup();

    await renderSignedIn({
      'DELETE /api/todos/64b7f9f1f1f1f1f1f1f1f1f2': () =>
        jsonResponse(
          { error: { code: 'INTERNAL_ERROR', message: 'Delete failed' } },
          { status: 500 },
        ),
    });

    await user.click(
      screen.getByRole('button', { name: /delete "buy milk"/i }),
    );

    await waitFor(() =>
      expect(screen.getByText('Buy milk')).toBeInTheDocument(),
    );
  });

  it('keeps the typed text when creating a todo fails', async () => {
    const user = userEvent.setup();

    await renderSignedIn({
      'POST /api/todos': () =>
        jsonResponse(
          { error: { code: 'INTERNAL_ERROR', message: 'Create failed' } },
          { status: 500 },
        ),
    });

    const input = screen.getByRole('textbox', { name: /new todo/i });
    await user.type(input, 'Retry me');
    await user.click(screen.getByRole('button', { name: /add todo/i }));

    await waitFor(() => expect(screen.getByDisplayValue('Retry me')).toBe(input));
    expect(screen.queryByText('Retry me')).not.toBeInTheDocument();
  });

  it('deletes all todos after confirmation', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);

    await renderSignedIn({
      'DELETE /api/todos': () => jsonResponse({ deletedCount: 1 }),
    });

    await user.click(screen.getByRole('button', { name: /delete all/i }));

    expect(confirmSpy).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(screen.queryByText('Buy milk')).not.toBeInTheDocument(),
    );
    expect(screen.getByText(/nothing here yet/i)).toBeInTheDocument();
  });

  it('renders a load error with a working retry action', async () => {
    const user = userEvent.setup();
    let attempts = 0;

    tokenStorage.set('valid-token');
    vi.stubGlobal(
      'fetch',
      createFetchMock(({ url, method }) => {
        if (url === '/api/auth/me') {
          return jsonResponse({ user: alice });
        }

        if (url === '/api/todos' && method === 'GET') {
          attempts += 1;

          return attempts === 1
            ? jsonResponse(
                { error: { code: 'INTERNAL_ERROR', message: 'Database down' } },
                { status: 500 },
              )
            : jsonResponse({ todos: [makeTodo()] });
        }

        throw new Error(`Unhandled request: ${method} ${url}`);
      }),
    );

    renderApp({ route: '/' });

    expect(await screen.findByText('Database down')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByText('Buy milk')).toBeInTheDocument();
  });
});
