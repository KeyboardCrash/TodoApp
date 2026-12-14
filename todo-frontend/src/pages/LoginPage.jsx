import { useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';
import { notifySuccess } from '../lib/notifications';
import { validateLogin } from '../lib/validation';

export default function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const destination = location.state?.from?.pathname ?? '/';

  if (isAuthenticated) {
    return <Navigate to={destination} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const validationErrors = validateLogin({ username, password });

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setIsSubmitting(true);

    try {
      await login({ username: username.trim(), password });
      notifySuccess('Welcome back!', 'logged-in');
      navigate(destination, { replace: true });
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
          <h1 className="h3 text-center mb-1">Welcome back</h1>
          <p className="text-center text-muted mb-4">
            Log in to see your todos.
          </p>

          {formError ? (
            <Alert variant="danger" role="alert">
              {formError}
            </Alert>
          ) : null}

          <Form onSubmit={handleSubmit} noValidate>
            <Form.Group className="mb-3" controlId="login-username">
              <Form.Label>Username</Form.Label>
              <Form.Control
                autoFocus
                autoComplete="username"
                value={username}
                isInvalid={Boolean(fieldErrors.username)}
                maxLength={100}
                onChange={(event) => {
                  setUsername(event.target.value);
                  setFieldErrors((previous) => ({
                    ...previous,
                    username: undefined,
                  }));
                  setFormError(null);
                }}
              />
              <Form.Control.Feedback type="invalid">
                {fieldErrors.username}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-4" controlId="login-password">
              <Form.Label>Password</Form.Label>
              <Form.Control
                type="password"
                autoComplete="current-password"
                value={password}
                isInvalid={Boolean(fieldErrors.password)}
                maxLength={72}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setFieldErrors((previous) => ({
                    ...previous,
                    password: undefined,
                  }));
                  setFormError(null);
                }}
              />
              <Form.Control.Feedback type="invalid">
                {fieldErrors.password}
              </Form.Control.Feedback>
            </Form.Group>

            <Button
              className="w-100"
              size="lg"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Logging in…' : 'Log in'}
            </Button>
          </Form>

          <p className="text-center text-muted mt-4 mb-0">
            Need an account? <Link to="/register">Register</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
