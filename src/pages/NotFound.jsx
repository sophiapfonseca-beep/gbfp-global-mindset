import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <section className="wrap state">
      <h1 className="state__title">Page not found</h1>
      <p className="state__text">The address you opened does not exist.</p>
      <Link className="btn btn--primary" to="/">Back to start</Link>
    </section>
  );
}
