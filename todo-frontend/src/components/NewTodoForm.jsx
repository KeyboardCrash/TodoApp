import { useState } from 'react';
import { Button, Form, InputGroup } from 'react-bootstrap';

import { validateTodoTitle } from '../lib/validation';

export default function NewTodoForm({
  onSubmit,
  isSubmitting,
  disabled = false,
}) {
  const [title, setTitle] = useState('');
  const [error, setError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const isBusy = disabled || isSubmitting || isSaving;
  const canSubmit = !isBusy && title.trim().length > 0;

  async function handleSubmit(event) {
    event.preventDefault();

    const validationError = validateTodoTitle(title);

    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      await onSubmit(title.trim());
      setTitle('');
    } catch {
      // The page-level handler already shows a toast. Keep the text so the
      // user can retry without retyping.
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Form onSubmit={handleSubmit} noValidate>
      <InputGroup className={error ? 'mb-2 has-validation' : 'mb-2'}>
        <Form.Control
          aria-label="New todo"
          placeholder="What needs doing?"
          autoFocus
          maxLength={200}
          value={title}
          isInvalid={Boolean(error)}
          disabled={isBusy}
          onChange={(event) => {
            setTitle(event.target.value);

            if (error) {
              setError(null);
            }
          }}
        />
        <Button type="submit" variant="primary" disabled={!canSubmit}>
          {isSaving || isSubmitting ? 'Adding…' : 'Add todo'}
        </Button>
        <Form.Control.Feedback type="invalid">{error}</Form.Control.Feedback>
      </InputGroup>
    </Form>
  );
}
