import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <main className="app-page">
      <section className="page-container empty-state">
        <p className="page-eyebrow">404 · Page not found</p>
        <h1>We couldn’t find that page.</h1>
        <p>It may have moved, or the address may be incorrect.</p>
        <Link className="page-button page-button-primary" to="/">Return to InterConnect</Link>
      </section>
    </main>
  );
}
