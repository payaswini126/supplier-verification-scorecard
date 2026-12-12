import { lazy, StrictMode, Suspense, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import Nav, { Logo } from './components/Nav';
import Landing from './pages/Landing';
import { scrollToTop, startLenis } from './lib/smooth';
import 'lenis/dist/lenis.css';
import './styles.css';

const Register = lazy(() => import('./pages/Register'));
const NewSupplier = lazy(() => import('./pages/NewSupplier'));
const SupplierPage = lazy(() => import('./pages/SupplierPage'));
const NotFound = lazy(() => import('./pages/NotFound'));

const TITLES: Record<string, string> = {
  '/': 'VendorVet: Verify a New Supplier Before You Pay',
  '/app': 'Supplier Register · VendorVet',
  '/app/new': 'Vet a New Supplier · VendorVet',
};

function Shell() {
  const { pathname } = useLocation();
  useEffect(() => { startLenis(); }, []);
  useEffect(() => { scrollToTop(); if (TITLES[pathname]) document.title = TITLES[pathname]; }, [pathname]);
  return (
    <>
      <Nav />
      <Suspense fallback={<main id="main" className="page"><p className="mono">Loading…</p></main>}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/app" element={<Register />} />
          <Route path="/app/new" element={<NewSupplier />} />
          <Route path="/app/s/:id" element={<SupplierPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <footer className="foot">
        <div>
          <p className="brand"><Logo /><span className="brand-word">VendorVet</span></p>
          <p className="small">A portfolio project by <a href="https://payaswini-portfolio-seven.vercel.app/">Payaswini N</a> · <a href="https://github.com/payaswini126/supplier-verification-scorecard">Source on GitHub</a></p>
        </div>
        <p className="small">Problem from Razorpay <a href="https://razorpay.com/m/fix-my-itch/">Fix My Itch</a> (B2B Services, itch score 76). Suppliers are SYNTHETIC demo data with fictional names. Checks are structural; always confirm GST status on the official GST portal. Not legal or tax advice.</p>
        <nav aria-label="Footer" className="small"><Link to="/app">Register</Link> · <Link to="/app/new">Vet a supplier</Link> · <a href="/#how">How it works</a></nav>
      </footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><Shell /></BrowserRouter></StrictMode>);
