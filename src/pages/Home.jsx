import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { createToken, rememberToken, lastToken, buildFormUrl, TALLY_FORM_URL } from '../lib/session.js';
import { DIMENSION_INFO } from '../../shared/interpretation.js';
import { DIMENSIONS } from '../../shared/assessment.config.js';
import Direct from './Direct.jsx';

// Static hosting (GitHub Pages): no server, results come from the Tally redirect.
const STATIC = import.meta.env.VITE_STATIC === '1';

export default function Home() {
  const [params] = useSearchParams();
  const testMode = params.get('test') === '1';
  const [starting, setStarting] = useState(false);
  const previous = STATIC ? null : lastToken();

  // The Tally redirect lands here with the scores in the address (?n=…&i=…&e=…&s=…).
  if (params.has('i') || params.has('e') || params.has('s')) return <Direct />;

  function start() {
    setStarting(true);
    if (STATIC) return window.location.assign(TALLY_FORM_URL);
    const token = createToken();
    rememberToken(token);
    window.location.assign(buildFormUrl(token, { test: testMode }));
  }

  return (
    <div className="home">
      <section className="hero wrap">
        <p className="eyebrow">GBFP · Global Mindset</p>
        <h1 className="display">Global Mindset Assessment</h1>
        <p className="lede">
          A short self-assessment of the capabilities that help leaders work effectively with people,
          organisations and markets that differ from their own. When you finish, you will receive a private,
          personalised report with your profile across the three dimensions of Global Mindset.
        </p>

        {testMode && !STATIC && (
          <p className="notice notice--test" role="status">
            Test mode: responses submitted from this page are stored and displayed as test data.
          </p>
        )}

        <div className="actions">
          {TALLY_FORM_URL ? (
            <button type="button" className="btn btn--primary" onClick={start} disabled={starting}>
              {starting ? 'Opening the questionnaire…' : 'Start the assessment'}
            </button>
          ) : (
            <p className="notice notice--error" role="alert">
              The questionnaire link is not configured yet. Set the <code>VITE_TALLY_FORM_URL</code> environment
              variable in Netlify and redeploy.
            </p>
          )}
          {previous && (
            <Link className="btn btn--ghost" to={`/result?t=${encodeURIComponent(previous)}`}>
              Open my latest result
            </Link>
          )}
        </div>
        <p className="fineprint">
          Your report is available only through your personal link. Please keep it — it is not listed anywhere
          and cannot be recovered by changing the address.
        </p>
      </section>

      <section className="wrap dims-intro" aria-labelledby="dims-title">
        <h2 id="dims-title" className="section-title">The three dimensions</h2>
        <ol className="dims-intro__list">
          {DIMENSIONS.map((d, i) => (
            <li key={d.id}>
              <span className="dims-intro__num">0{i + 1}</span>
              <h3>{d.label}</h3>
              <p>{DIMENSION_INFO[d.id].short}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
