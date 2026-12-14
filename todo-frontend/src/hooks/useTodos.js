import { useCallback, useEffect, useRef, useState } from 'react';

import { api } from '../lib/api';

export function useTodos() {
  const [todos, setTodos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [pendingIds, setPendingIds] = useState(() => new Set());

  const todosRef = useRef(todos);

  useEffect(() => {
    todosRef.current = todos;
  }, [todos]);

  const setPending = useCallback((id, pending) => {
    setPendingIds((previous) => {
      const next = new Set(previous);

      if (pending) {
        next.add(id);
      } else {
        next.delete(id);
      }

      return next;
    });
  }, []);

  const load = useCallback(async (signal) => {
    setIsLoading(true);
    setLoadError(null);

    try {
      const data = await api.get('/todos', { signal });
      setTodos(data.todos);
    } catch (error) {
      if (error.name === 'AbortError') {
        return;
      }

      setLoadError(error.message);
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);

    return () => controller.abort();
  }, [load]);

  const create = useCallback(async (title) => {
    setIsCreating(true);

    try {
      const data = await api.post('/todos', { title });
      setTodos((previous) => [data.todo, ...previous]);
      return data.todo;
    } finally {
      setIsCreating(false);
    }
  }, []);

  const update = useCallback(
    async (id, changes) => {
      const previousTodo = todosRef.current.find((todo) => todo.id === id);

      if (!previousTodo) {
        return undefined;
      }

      setPending(id, true);
      setTodos((previous) =>
        previous.map((todo) =>
          todo.id === id ? { ...todo, ...changes } : todo,
        ),
      );

      try {
        const data = await api.patch(`/todos/${id}`, changes);
        setTodos((previous) =>
          previous.map((todo) => (todo.id === id ? data.todo : todo)),
        );
        return data.todo;
      } catch (error) {
        setTodos((previous) =>
          previous.map((todo) => (todo.id === id ? previousTodo : todo)),
        );
        throw error;
      } finally {
        setPending(id, false);
      }
    },
    [setPending],
  );

  const remove = useCallback(
    async (id) => {
      const previousTodos = todosRef.current;
      const previousTodo = previousTodos.find((todo) => todo.id === id);

      if (!previousTodo) {
        return;
      }

      const previousIndex = previousTodos.indexOf(previousTodo);
      setPending(id, true);
      setTodos((previous) => previous.filter((todo) => todo.id !== id));

      try {
        await api.delete(`/todos/${id}`);
      } catch (error) {
        setTodos((previous) => {
          const next = [...previous];
          next.splice(Math.min(previousIndex, next.length), 0, previousTodo);
          return next;
        });
        throw error;
      } finally {
        setPending(id, false);
      }
    },
    [setPending],
  );

  const clearAll = useCallback(async () => {
    const previousTodos = todosRef.current;

    if (previousTodos.length === 0) {
      return 0;
    }

    setIsClearing(true);
    setTodos([]);

    try {
      const data = await api.delete('/todos');
      return data.deletedCount;
    } catch (error) {
      setTodos(previousTodos);
      throw error;
    } finally {
      setIsClearing(false);
    }
  }, []);

  const reload = useCallback(() => load(), [load]);

  return {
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
  };
}
