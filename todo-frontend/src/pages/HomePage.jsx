import { useCallback, useEffect, useMemo } from 'react';
import { Alert, Button, Container, Spinner } from 'react-bootstrap';

import NewTodoForm from '../components/NewTodoForm';
import TodoItem from '../components/TodoItem';
import { useAuth } from '../context/AuthContext';
import { useTodos } from '../hooks/useTodos';
import { notifyError, notifySuccess } from '../lib/notifications';

export default function HomePage() {
  const { user } = useAuth();
  const {
    todos,
    isLoading,
    loadError,
    isCreating,
    isClearing,
    pendingIds,
    create,
    update,
    remove,
    clearAll,
    reload,
  } = useTodos();

  useEffect(() => {
    if (loadError) {
      notifyError({ message: loadError, code: 'todos-load' });
    }
  }, [loadError]);

  const completedCount = useMemo(
    () => todos.filter((todo) => todo.completed).length,
    [todos],
  );

  const handleCreate = useCallback(
    async (title) => {
      try {
        await create(title);
        notifySuccess('Todo added.', 'todo-created');
      } catch (error) {
        notifyError(error, 'Could not add that todo.');
        throw error;
      }
    },
    [create],
  );

  const handleUpdate = useCallback(
    async (id, changes) => {
      try {
        await update(id, changes);
      } catch (error) {
        notifyError(error, 'Could not update that todo.');
        throw error;
      }
    },
    [update],
  );

  const handleDelete = useCallback(
    async (id) => {
      try {
        await remove(id);
        notifySuccess('Todo deleted.', 'todo-deleted');
      } catch (error) {
        notifyError(error, 'Could not delete that todo.');
        throw error;
      }
    },
    [remove],
  );

  const handleClearAll = useCallback(async () => {
    const confirmed = window.confirm(
      'Delete every todo in your account? This cannot be undone.',
    );

    if (!confirmed) {
      return;
    }

    try {
      const deletedCount = await clearAll();
      notifySuccess(`Deleted ${deletedCount} todo(s).`, 'todos-cleared');
    } catch (error) {
      notifyError(error, 'Could not delete your todos.');
    }
  }, [clearAll]);

  return (
    <Container className="home-page py-4">
      <header className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
        <div>
          <h1 className="h2 mb-1">Welcome, {user.username}!</h1>
          <p className="text-muted mb-0">
            {todos.length === 0
              ? 'Add your first todo to get started.'
              : `${completedCount} of ${todos.length} complete`}
          </p>
        </div>

        {todos.length > 0 ? (
          <Button
            variant="outline-danger"
            size="sm"
            disabled={isClearing || isCreating || pendingIds.size > 0}
            onClick={() => void handleClearAll()}
          >
            {isClearing ? 'Deleting…' : 'Delete all'}
          </Button>
        ) : null}
      </header>

      <NewTodoForm
        onSubmit={handleCreate}
        isSubmitting={isCreating}
        disabled={isLoading || isClearing}
      />

      {isLoading ? (
        <div className="text-center py-5">
          <Spinner animation="border" role="status" aria-label="Loading todos" />
        </div>
      ) : null}

      {!isLoading && loadError ? (
        <Alert variant="danger" className="mt-3" role="alert">
          <Alert.Heading className="h6">Could not load your todos</Alert.Heading>
          <p className="mb-2">{loadError}</p>
          <Button size="sm" variant="outline-danger" onClick={() => void reload()}>
            Try again
          </Button>
        </Alert>
      ) : null}

      {!isLoading && !loadError && todos.length === 0 ? (
        <div className="empty-state text-center text-muted py-5">
          <p className="mb-1">Nothing here yet.</p>
          <p className="mb-0">Type a todo above and press Add.</p>
        </div>
      ) : null}

      {!isLoading && !loadError && todos.length > 0 ? (
        <ul className="list-group todo-list mt-3">
          {todos.map((todo) => (
            <TodoItem
              key={todo.id}
              todo={todo}
              isPending={pendingIds.has(todo.id)}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
            />
          ))}
        </ul>
      ) : null}
    </Container>
  );
}
