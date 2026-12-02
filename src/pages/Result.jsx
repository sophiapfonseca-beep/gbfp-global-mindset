import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fetchResult, rememberToken } from '../lib/session.js';
import { BANDS } from '../../shared/assessment.config.js';
import { interpret } from '../../shared/interpretation.js';
import { ScoreGauge, ScoreBar, RadarProfile, fmt, DIM_COLORS } from '../components/Charts.jsx';

const POLL_INTERVAL_MS = 2500;
const POLL_ATTEMPTS = 24; // ≈ 1 minute — the Tally webhook normally arrives within seconds

const sortedBands = [...BANDS].sort((a, b) => a.min - b.min);
const bandMarksText = sortedBands.filter((b) => b.min > 0).map((b) => b.min).join(', ');

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export default function Result() {
  const [params] = useSearchParams();
  const token = params.get('t') || '';
  const [state, setState] = useState({ phase: 'loading', attempt: 0 });
  const [waited, setWaited] = useState(false);
  const run = useRef(0);

  const load = useCallback(async () => {
    const id = ++run.current;
    const ctrl = new AbortController();
    setState({ phase: 'loading', attempt: 0 });
    for (let attempt = 1; attempt <= POLL_ATTEMPTS; attempt++) {
      if (id !== run.current) return ctrl.abort();
      try {
        const r = await fetchResult(token, ctrl.signal);
        if (id !== run.current) return;
        if (r.status === 'ready') {
          rememberToken(token);
          return setState({ phase: 'ready', data: r });
        }
        if (r.status === 'invalid') return setState({ phase: 'invalid' });
        setWaited(true);
        setState({ phase: 'loading', attempt });
      } catch (err) {
        if (id !== run.current) return;
        return setState({ phase: 'error', message: err.message });
      }
      await new Promise((res) => setTimeout(res, POLL_INTERVAL_MS));
    }
    if (id === run.current) setState({ phase: 'timeout' });
  }, [token]);

  useEffect(() => {
    load();
    return () => {
      run.current++;
    };
  }, [load]);

  if (state.phase === 'loading') {
    return (
      <section className="wrap state" aria-live="polite" aria-busy="true">
        <div className="loader" aria-hidden="true"><span /><span /><span /></div>
        <h1 className="state__title">{waited ? 'Processing your responses' : 'Preparing your report'}</h1>
        <p className="state__text">
          {waited
            ? 'Your answers are being received and scored. This usually takes only a few seconds.'
            : 'Loading your personal results…'}
        </p>
      </section>
    );
  }

  if (state.phase === 'invalid') {
    return (
      <StateMessage title="This link is not valid">
        The address seems incomplete. Please open the exact link you received after completing the assessment.
      </StateMessage>
    );
  }

  if (state.phase === 'timeout') {
    return (
      <StateMessage title="Your result is not available yet" retry={load}>
        We have not yet received your responses for this link. If you have just submitted the questionnaire,
        please wait a moment and try again. If the problem persists, contact the GBFP program team and share this
        link with them.
      </StateMessage>
    );
  }

  if (state.phase === 'error') {
    return (
      <StateMessage title="We could not load your result" retry={load}>
        A temporary error occurred while contacting the server. Please try again in a moment.
      </StateMessage>
    );
  }

  return <Report data={state.data} justProcessed={waited} />;
}

export function StateMessage({ title, children, retry }) {
  return (
    <section className="wrap state" role="alert">
      <h1 className="state__title">{title}</h1>
      <p className="state__text">{children}</p>
      <div className="actions actions--center">
        {retry && (
          <button type="button" className="btn btn--primary" onClick={retry}>Try again</button>
        )}
        <Link className="btn btn--ghost" to="/">Back to start</Link>
      </div>
    </section>
  );
}

export function Report({ data, justProcessed }) {
  const { scores, participantName, submittedAt, isTest } = data;
  const view = useMemo(() => interpret(scores), [scores]);
  const [copied, setCopied] = useState(false);
  const date = submittedAt ? dateFmt.format(new Date(submittedAt)) : '';

  useEffect(() => {
    const prev = document.title;
    document.title = `Global Mindset Assessment${participantName ? ` – ${participantName}` : ''}`;
    return () => {
      document.title = prev;
    };
  }, [participantName]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copy your personal link:', window.location.href);
    }
  }

  return (
    <article className="report">
      {isTest && (
        <div className="test-ribbon" role="note">TEST DATA — fictitious responses, not a real participant result</div>
      )}

      {justProcessed && (
        <div className="wrap">
          <p className="notice notice--ok" role="status">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3 3 7-7" /></svg>
            Your responses have been received and processed. Save this page’s link to return to your report.
          </p>
        </div>
      )}

      <header className="wrap report__head">
        <p className="eyebrow">GBFP · Individual report</p>
        <h1 className="display">Your Global Mindset Assessment</h1>
        <dl className="meta">
          {participantName && (
            <div><dt>Participant</dt><dd>{participantName}</dd></div>
          )}
          {date && (
            <div><dt>Completed</dt><dd>{date}</dd></div>
          )}
        </dl>
        <p className="lede">
          Global Mindset is the set of individual attributes that helps leaders influence people, groups and
          organisations from other parts of the world (Javidan &amp; Bowen, 2013). This report summarises your
          self-assessment across its three dimensions and offers suggestions for your development during and
          beyond the program.
        </p>
      </header>

      <section className="wrap block overall" aria-labelledby="overall-title">
        <div className="overall__gauge">
          <h2 id="overall-title" className="section-title">Overall result</h2>
          <ScoreGauge value={scores.overall} band={view.overallBand} />
          <p className="scale-note">Score on a 0–100 scale</p>
        </div>
        <div className="overall__text">
          {view.summary.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </section>

      <section className="block block--tint" aria-labelledby="profile-title">
        <div className="wrap profile">
          <div className="profile__chart">
            <h2 id="profile-title" className="section-title">Your profile</h2>
            <RadarProfile dims={view.dims} />
          </div>
          <div className="profile__list">
            {view.dims.map((d) => (
              <div className="profile__row" key={d.id}>
                <div className="profile__row-head">
                  <span className="profile__name">
                    <i className="swatch" style={{ background: DIM_COLORS[d.id] }} />
                    {d.label}
                  </span>
                  <span className="profile__score">{fmt(d.score)}</span>
                </div>
                <ScoreBar value={d.score} label={d.label} color={DIM_COLORS[d.id]} />
                <span className="profile__band">{d.band.label}</span>
              </div>
            ))}
            <p className="scale-note">Marks on each bar show the reading-band thresholds ({bandMarksText}).</p>
          </div>
        </div>
      </section>

      <section className="wrap block" aria-labelledby="dims-title">
        <h2 id="dims-title" className="section-title">The three dimensions</h2>
        <div className="dim-cards">
          {view.dims.map((d, i) => (
            <section className="dim-card" key={d.id} aria-labelledby={`dim-${d.id}`}>
              <span className="dim-card__num">0{i + 1}</span>
              <h3 id={`dim-${d.id}`}>{d.label}</h3>
              <p className="dim-card__def">{d.short}</p>
              <div className="dim-card__score">
                <span className="dim-card__value">{fmt(d.score)}</span>
                <span className="dim-card__of">/ 100 · {d.band.label}</span>
              </div>
              <ScoreBar value={d.score} label={d.label} />
              <p className="dim-card__text">{d.text}</p>
            </section>
          ))}
        </div>
      </section>

      <nav className="wrap actions report__actions no-print" aria-label="Report actions">
        <button type="button" className="btn btn--primary" onClick={() => window.print()}>Print or save as PDF</button>
        <button type="button" className="btn btn--ghost" onClick={copyLink}>
          {copied ? 'Link copied' : 'Copy my personal link'}
        </button>
        <Link className="btn btn--ghost" to="/">Back to start</Link>
      </nav>
    </article>
  );
}
