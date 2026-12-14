import { useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import { Link, Navigate, useNavigate } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';
import { notifySuccess } from '../lib/notifications';
import { validateRegistration } from '../lib/validation';

const EMPTY_FIELDS = {
  username: '',
  password: '',
  confirmPassword: '',
};

export default function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [fields, setFields] = useState(EMPTY_FIELDS);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  function updateField(name, value) {
    setFields((previous) => ({ ...previous, [name]: value }));
    setFieldErrors((previous) => ({ ...previous, [name]: undefined }));
    setFormError(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const validationErrors = validateRegistration(fields);

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setIsSubmitting(true);

    try {
      await register({
        username: fields.username.trim(),
        password: fields.password,
      });
      notifySuccess('Your account is ready.', 'registered');
      navigate('/', { replace: true });
    } catch (error) {
      setFormError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-card">
      <div className="card shadow-sm">
        <div className="card-body p-4">
          <h1 className="h3 text-center mb-1">Create an account</h1>
          <p className="text-center text-muted mb-4">
            Your todos stay private to your account.
          </p>

          {formError ? (
            <Alert variant="danger" role="alert">
              {formError}
            </Alert>
          ) : null}

          <Form onSubmit={handleSubmit} noValidate>
            <Form.Group className="mb-3" controlId="register-username">
              <Form.Label>Username</Form.Label>
              <Form.Control
                autoFocus
                autoComplete="username"
                value={fields.username}
                isInvalid={Boolean(fieldErrors.username)}
                maxLength={32}
                onChange={(event) => updateField('username', event.target.value)}
              />
              <Form.Text className="text-muted">
                3–32 characters: letters, numbers, dots, underscores, or hyphens.
              </Form.Text>
              <Form.Control.Feedback type="invalid">
                {fieldErrors.username}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="register-password">
              <Form.Label>Password</Form.Label>
              <Form.Control
                type="password"
                autoComplete="new-password"
                value={fields.password}
                isInvalid={Boolean(fieldErrors.password)}
                maxLength={72}
                onChange={(event) => updateField('password', event.target.value)}
              />
              <Form.Control.Feedback type="invalid">
                {fieldErrors.password}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-4" controlId="register-confirm-password">
              <Form.Label>Confirm password</Form.Label>
              <Form.Control
                type="password"
                autoComplete="new-password"
                value={fields.confirmPassword}
                isInvalid={Boolean(fieldErrors.confirmPassword)}
                maxLength={72}
                onChange={(event) =>
                  updateField('confirmPassword', event.target.value)
                }
              />
              <Form.Control.Feedback type="invalid">
                {fieldErrors.confirmPassword}
              </Form.Control.Feedback>
            </Form.Group>

            <Button
              className="w-100"
              size="lg"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Creating account…' : 'Create account'}
            </Button>
          </Form>

          <p className="text-center text-muted mt-4 mb-0">
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
