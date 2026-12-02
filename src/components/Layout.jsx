import { Link, Outlet, useLocation } from 'react-router-dom';
import FdcMark from './FdcMark.jsx';

export default function Layout() {
  const { search, pathname } = useLocation();
  const isResult = /[?&](i|e|s)=/.test(search);
  // The landing page draws its own full-bleed purple design.
  if ((pathname === '/' || pathname === '') && !isResult) {
    return (
      <div className="page page--plum">
        <Outlet />
      </div>
    );
  }
  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar__inner">
          <Link to="/" className="fdc-link" aria-label="Fundação Dom Cabral — home">
            <FdcMark />
          </Link>
          <h1 className="topbar__title">
            Global Mindset Assessment{isResult && <span className="topbar__sub"> / Results</span>}
          </h1>
          <span className="topbar__spacer" aria-hidden="true" />
        </div>
        <svg className="topbar__arcs" viewBox="0 0 260 140" aria-hidden="true">
          <circle cx="230" cy="-20" r="150" fill="none" stroke="var(--orange)" strokeWidth="1.5" />
          <circle cx="240" cy="-30" r="135" fill="var(--lilac)" />
          <circle cx="270" cy="-45" r="105" fill="var(--plum)" />
          <circle cx="290" cy="-55" r="70" fill="#fff" />
        </svg>
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer className="footer">
        <div className="wrap footer__inner">
          <span>© {new Date().getFullYear()} Fundação Dom Cabral · Global Business and Finance Program</span>
          <span>Global Mindset framework: Javidan &amp; Bowen (2013)</span>
        </div>
      </footer>
    </div>
  );
}
