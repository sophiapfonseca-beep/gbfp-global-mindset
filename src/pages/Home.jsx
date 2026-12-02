import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createToken, rememberToken, buildFormUrl, TALLY_FORM_URL } from '../lib/session.js';
import FdcMark from '../components/FdcMark.jsx';
import Direct from './Direct.jsx';

// Static hosting (GitHub Pages): results come from the Tally redirect.
const STATIC = import.meta.env.VITE_STATIC === '1';

/** Orange outline ellipse that wraps the top-right corner of a card. */
function CardRing() {
  return (
    <svg className="slide-card__ring" viewBox="0 0 200 300" aria-hidden="true" preserveAspectRatio="none">
      <ellipse cx="100" cy="150" rx="88" ry="145" transform="rotate(22 100 150)" />
    </svg>
  );
}

export default function Home() {
  const [params] = useSearchParams();
  const [starting, setStarting] = useState(false);

  // The Tally redirect lands here with the scores in the address (?n=…&i=…&e=…&s=…).
  if (params.has('i') || params.has('e') || params.has('s')) return <Direct />;

  function start() {
    setStarting(true);
    if (STATIC) return window.location.assign(TALLY_FORM_URL);
    const token = createToken();
    rememberToken(token);
    window.location.assign(buildFormUrl(token, { test: params.get('test') === '1' }));
  }

  return (
    <section className="landing">
      <svg className="landing__bg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <ellipse cx="1390" cy="300" rx="190" ry="420" transform="rotate(-18 1390 300)" className="ln ln--white" />
        <ellipse cx="1270" cy="760" rx="300" ry="330" className="ln ln--orange" />
        <path d="M-60 600 C 80 640, 160 760, 200 940" className="ln ln--lilac" />
        <path d="M120 980 C 260 860, 560 860, 760 980" className="ln ln--lilac" />
      </svg>

      <div className="landing__inner">
        <header className="landing__top">
          <FdcMark light />
          <span className="landing__program">Global Business and Finance Program</span>
        </header>

        <h1 className="landing__title">Global Mindset Survey</h1>
        
        <article className="invite">
          <CardRing />
          <div className="invite__body">
            <p>
              Global Mindset has become an <strong>indispensable competency for business leaders</strong>: it broadens
              the ability to understand different cultures, markets and perspectives, supporting more strategic
              decisions focused on <strong>creating opportunities and mitigating risks</strong>.
            </p>
            <p>
              We invite you to take part in this survey, which will identify <strong>your level of Global Mindset</strong>{' '}
              and offer <strong>practical contributions</strong> so you can keep developing this competency.
            </p>

            <div className="invite__dims" aria-label="What the survey measures">
              <span className="invite__dims-label">What it measures</span>
              <ul>
                <li><i style={{ background: 'var(--lilac)' }} />Intellectual Capital</li>
                <li><i style={{ background: 'var(--plum)' }} />Emotional Capital</li>
                <li><i style={{ background: 'var(--orange)' }} />Social Capital</li>
              </ul>
            </div>

            <div className="invite__cta">
              {TALLY_FORM_URL ? (
                <button type="button" className="btn btn--cta" onClick={start} disabled={starting}>
                  {starting ? 'Opening the survey…' : 'Take part!'}
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5" /></svg>
                </button>
              ) : (
                <p className="notice notice--error" role="alert">The questionnaire link has not been configured yet.</p>
              )}
              <span className="invite__note">9 questions · your results appear as soon as you finish</span>
            </div>
          </div>
        </article>
      </div>

      <footer className="landing__foot">
        © {new Date().getFullYear()} Fundação Dom Cabral · Global Mindset framework: Javidan &amp; Bowen (2013)
      </footer>
    </section>
  );
}
