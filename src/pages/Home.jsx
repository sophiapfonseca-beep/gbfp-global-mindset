import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createToken, rememberToken, buildFormUrl, TALLY_FORM_URL } from '../lib/session.js';
import Intro from '../components/Intro.jsx';
import Direct from './Direct.jsx';

// Static hosting (GitHub Pages): results come from the Tally redirect.
const STATIC = import.meta.env.VITE_STATIC === '1';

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
    <section className="sheet">
      <Intro>
        <p>
          The assessment takes only a few minutes. When you finish, you will see your results for each of the three
          dimensions, on a scale from 3 (low level of global mindset) to 12 (high level of global mindset).
        </p>
      </Intro>

      <div className="start-card">
        <div>
          <h2 className="start-card__title">Ready to start?</h2>
          <p>Answer honestly: there are no right or wrong answers.</p>
        </div>
        {TALLY_FORM_URL ? (
          <button type="button" className="btn btn--primary btn--lg" onClick={start} disabled={starting}>
            {starting ? 'Opening the questionnaire…' : 'Start the assessment'}
          </button>
        ) : (
          <p className="notice notice--error" role="alert">The questionnaire link has not been configured yet.</p>
        )}
      </div>
    </section>
  );
}
