import { Button, Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <Container className="py-5 text-center">
      <h1 className="h3">Page not found</h1>
      <p className="text-muted">
        The page you are looking for does not exist.
      </p>
      <Button as={Link} to="/" variant="primary">
        Back to your todos
      </Button>
    </Container>
  );
}
