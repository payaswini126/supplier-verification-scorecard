import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main id="main" className="page narrow center">
      <p className="mono hud">ERROR 404 · NOT ON THE REGISTER</p>
      <h1 className="h1">This page failed verification.</h1>
      <p className="lede">The link may be old, or the supplier was deleted.</p>
      <p><Link to="/app" className="btn primary">Back to the register</Link></p>
    </main>
  );
}
