import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { parseDirectParams } from '../../shared/direct.js';
import Intro from '../components/Intro.jsx';
import BarChart from '../components/BarChart.jsx';

/**
 * Results built from the sums the Tally form sends in its redirect address:
 * ?n=<nome>&i=<Intellectual Score>&e=<Emotional Score>&s=<Social Score>
 */
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export default function Direct() {
  const [params] = useSearchParams();
  const parsed = useMemo(() => parseDirectParams(params), [params]);
  const [copied, setCopied] = useState(false);
  const name = parsed.ok ? parsed.data.participantName : '';

  useEffect(() => {
    const prev = document.title;
    document.title = `Global Mindset Assessment${name ? ` – ${name}` : ''}`;
    return () => {
      document.title = prev;
    };
  }, [name]);

  if (!parsed.ok) {
    return (
      <section className="sheet">
        <div className="panel panel--center">
          <h2 className="panel__title">We could not read your results</h2>
          <p>
            This page receives the scores sent by the questionnaire. Please complete the assessment again or contact
            the GBFP program team.
          </p>
          <p className="muted small">Technical detail: {parsed.problems.join('; ')}</p>
          <Link className="btn btn--primary" to="/">Back to start</Link>
        </div>
      </section>
    );
  }

  const { raw, range } = parsed.data;
  const bars = [
    { label: 'Intellectual Capital', value: raw.intellectual, color: 'var(--lilac)' },
    { label: 'Emotional Capital', value: raw.psychological, color: 'var(--plum)' },
    { label: 'Social Capital', value: raw.social, color: 'var(--orange)' },
  ];

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copy the link to your results:', window.location.href);
    }
  }

  return (
    <section className="sheet">
      <Intro>
        <p>
          Your results were calculated from your survey answers and indicate your current level of development in
          each of the dimensions that make up this competency, on a scale from {range.min} (low level of global
          mindset) to {range.max} (high level of global mindset).
        </p>
      </Intro>

      <div className="chart-card">
        <div className="chart-card__head">
          {name && <span className="chart-card__name">{name}</span>}
          <span className="chart-card__date">{dateFmt.format(new Date())}</span>
        </div>
        <BarChart bars={bars} max={range.max} />
      </div>

      <nav className="sheet__actions no-print" aria-label="Actions">
        <button type="button" className="btn btn--primary" onClick={() => window.print()}>
          Print or save as PDF
        </button>
        <button type="button" className="btn btn--ghost" onClick={copyLink}>
          {copied ? 'Link copied' : 'Copy link to results'}
        </button>
        <Link className="btn btn--ghost" to="/">Back to start</Link>
      </nav>
    </section>
  );
}
