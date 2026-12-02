import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { parseDirectParams } from '../../shared/direct.js';
import Intro from '../components/Intro.jsx';
import BarChart from '../components/BarChart.jsx';

/**
 * Resultado montado a partir das somas que o Tally envia no redirecionamento:
 * ?n=<nome>&i=<Intellectual Score>&e=<Emotional Score>&s=<Social Score>
 */
const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

export default function Direct() {
  const [params] = useSearchParams();
  const parsed = useMemo(() => parseDirectParams(params), [params]);
  const [copied, setCopied] = useState(false);
  const name = parsed.ok ? parsed.data.participantName : '';

  useEffect(() => {
    const prev = document.title;
    document.title = `Diagnóstico Mindset Global${name ? ` – ${name}` : ''}`;
    return () => {
      document.title = prev;
    };
  }, [name]);

  if (!parsed.ok) {
    return (
      <section className="sheet">
        <div className="panel panel--center">
          <h2 className="panel__title">Não foi possível ler o seu resultado</h2>
          <p>
            Esta página recebe as pontuações enviadas pelo questionário. Responda o diagnóstico novamente ou fale com a
            equipe do programa.
          </p>
          <p className="muted small">Detalhe técnico: {parsed.problems.join('; ')}</p>
          <Link className="btn btn--primary" to="/">Voltar ao início</Link>
        </div>
      </section>
    );
  }

  const { raw, range } = parsed.data;
  const bars = [
    { label: 'Capital Intelectual', value: raw.intellectual, color: 'var(--lilac)' },
    { label: 'Capital Emocional', value: raw.psychological, color: 'var(--plum)' },
    { label: 'Capital Social', value: raw.social, color: 'var(--orange)' },
  ];

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copie o link do seu resultado:', window.location.href);
    }
  }

  return (
    <section className="sheet">
      <Intro>
        <p>
          Seu resultado foi calculado com base nas respostas à survey e indica o seu status de desenvolvimento do
          mindset global em cada uma das dimensões que constituem esta competência, em uma escala que vai de{' '}
          {range.min} (baixo nível de mindset global) a {range.max} (alto nível de mindset global).
        </p>
      </Intro>

      <div className="chart-card">
        <div className="chart-card__head">
          {name && <span className="chart-card__name">{name}</span>}
          <span className="chart-card__date">{dateFmt.format(new Date())}</span>
        </div>
        <BarChart bars={bars} max={range.max} />
      </div>

      <nav className="sheet__actions no-print" aria-label="Ações">
        <button type="button" className="btn btn--primary" onClick={() => window.print()}>
          Imprimir ou salvar em PDF
        </button>
        <button type="button" className="btn btn--ghost" onClick={copyLink}>
          {copied ? 'Link copiado' : 'Copiar link do resultado'}
        </button>
        <Link className="btn btn--ghost" to="/">Voltar ao início</Link>
      </nav>
    </section>
  );
}
