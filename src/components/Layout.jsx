import { Link, Outlet } from 'react-router-dom';

const LOGO_URL = (import.meta.env.VITE_LOGO_URL || '').trim();

export default function Layout() {
  return (
    <div className="page">
      <header className="masthead">
        <div className="wrap masthead__inner">
          <Link to="/" className="brand" aria-label="Global Mindset Assessment — home">
            {LOGO_URL ? (
              <img src={LOGO_URL} alt="Fundação Dom Cabral" className="brand__logo" />
            ) : (
              <span className="brand__name">Fundação Dom Cabral</span>
            )}
            <span className="brand__divider" aria-hidden="true" />
            <span className="brand__program">Global Business and Finance Program</span>
          </Link>
        </div>
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer className="footer">
        <div className="wrap footer__inner">
          <span>© {new Date().getFullYear()} Fundação Dom Cabral · GBFP</span>
          <span>Global Mindset framework: Javidan &amp; Bowen (2013)</span>
        </div>
      </footer>
    </div>
  );
}
