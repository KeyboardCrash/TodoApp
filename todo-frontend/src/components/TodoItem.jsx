import { memo, useEffect, useState } from 'react';
import { Button, Form } from 'react-bootstrap';

import { validateTodoTitle } from '../lib/validation';

function TodoItem({ todo, isPending, onUpdate, onDelete }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(todo.title);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isEditing) {
      setDraft(todo.title);
    }
  }, [todo.title, isEditing]);

  async function saveTitle() {
    const validationError = validateTodoTitle(draft);

    if (validationError) {
      setError(validationError);
      return;
    }

    const nextTitle = draft.trim();

    if (nextTitle === todo.title) {
      setIsEditing(false);
      setError(null);
      return;
    }

    try {
      await onUpdate(todo.id, { title: nextTitle });
      setIsEditing(false);
      setError(null);
    } catch {
      // Keep the editor open; the page shows the error toast.
    }
  }

  function cancelEditing() {
    setDraft(todo.title);
    setError(null);
    setIsEditing(false);
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      void saveTitle();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cancelEditing();
    }
  }

  async function handleToggle() {
    try {
      await onUpdate(todo.id, { completed: !todo.completed });
    } catch {
      // The optimistic update is rolled back by useTodos; the page shows a toast.
    }
  }

  async function handleDelete() {
    try {
      await onDelete(todo.id);
    } catch {
      // The page shows the error toast.
    }
  }

  return (
    <li className="list-group-item todo-item">
      <Form.Check
        type="checkbox"
        className="todo-checkbox"
        checked={todo.completed}
        disabled={isPending}
        onChange={() => void handleToggle()}
        aria-label={
          todo.completed
            ? `Mark "${todo.title}" as not complete`
            : `Mark "${todo.title}" as complete`
        }
      />

      {isEditing ? (
        <div className="todo-edit">
          <Form.Control
            size="sm"
            value={draft}
            isInvalid={Boolean(error)}
            autoFocus
            maxLength={200}
            aria-label={`Edit "${todo.title}"`}
            onChange={(event) => {
              setDraft(event.target.value);

              if (error) {
                setError(null);
              }
            }}
            onKeyDown={handleKeyDown}
          />
          <Form.Control.Feedback type="invalid">{error}</Form.Control.Feedback>
          <div className="todo-actions">
            <Button
              size="sm"
              variant="success"
              disabled={isPending}
              onClick={() => void saveTitle()}
            >
              Save
            </Button>
            <Button
              size="sm"
              variant="outline-secondary"
              disabled={isPending}
              onClick={cancelEditing}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <>
          <button
            type="button"
            className={
              todo.completed
                ? 'todo-title todo-title-completed'
                : 'todo-title'
            }
            title="Double-click to edit"
            disabled={isPending}
            onDoubleClick={() => {
              setDraft(todo.title);
              setIsEditing(true);
            }}
          >
            {todo.title}
          </button>

          <div className="todo-actions">
            <Button
              size="sm"
              variant="outline-secondary"
              disabled={isPending}
              aria-label={`Edit "${todo.title}"`}
              onClick={() => {
                setDraft(todo.title);
                setIsEditing(true);
              }}
            >
              Edit
            </Button>
            <Button
              size="sm"
              variant="outline-danger"
              disabled={isPending}
              aria-label={`Delete "${todo.title}"`}
              onClick={() => void handleDelete()}
            >
              Delete
            </Button>
          </div>
        </>
      )}
    </li>
  );
}

export default memo(TodoItem);
