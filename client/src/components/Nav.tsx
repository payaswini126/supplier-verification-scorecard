import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { onScroll } from '../lib/smooth';

export function Logo() {
  return (
    <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="27" cy="27" r="19" fill="#DFFF3A" stroke="#15131F" strokeWidth="5" />
      <path d="M41 41 L56 56" stroke="#15131F" strokeWidth="8" strokeLinecap="round" />
      <path d="M18 27 l6 6 l11 -12" fill="none" stroke="#15131F" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Frosted pill nav that shrinks once you scroll. */
export default function Nav() {
  const [small, setSmall] = useState(false);
  useEffect(() => onScroll((y) => setSmall(y > 40)), []);
  return (
    <header className={`nav${small ? ' small' : ''}`}>
      <a href="#main" className="skip">Skip to content</a>
      <Link to="/" className="brand" aria-label="VendorVet home"><Logo /><span className="brand-word">VendorVet</span></Link>
      <nav aria-label="Main">
        <NavLink to="/app" end>Register</NavLink>
        <NavLink to="/app/new">Vet a supplier</NavLink>
        <a href="/#how" className="hide-sm">How it works</a>
      </nav>
    </header>
  );
}
