import { Link, Outlet, useLocation } from 'react-router-dom';

const LOGO_URL = (import.meta.env.VITE_LOGO_URL || '').trim();

export default function Layout() {
  const { search } = useLocation();
  const isResult = /[?&](i|e|s)=/.test(search);
  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar__inner">
          <Link to="/" className="fdc-mark" aria-label="Fundação Dom Cabral — início">
            {LOGO_URL ? (
              <img src={LOGO_URL} alt="Fundação Dom Cabral" className="fdc-mark__img" />
            ) : (
              <>
                <span className="fdc-mark__letters">FDC</span>
                <span className="fdc-mark__name">Fundação<br />Dom<br />Cabral</span>
              </>
            )}
          </Link>
          <h1 className="topbar__title">
            Diagnóstico Mindset Global{isResult && <span className="topbar__sub"> / Resultado</span>}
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
          <span>Modelo de Mindset Global: Javidan &amp; Bowen (2013)</span>
        </div>
      </footer>
    </div>
  );
}
