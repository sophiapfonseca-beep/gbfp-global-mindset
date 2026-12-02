import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createToken, rememberToken, buildFormUrl, TALLY_FORM_URL } from '../lib/session.js';
import Intro from '../components/Intro.jsx';
import Direct from './Direct.jsx';

// Hospedagem estática (GitHub Pages): o resultado vem do redirecionamento do Tally.
const STATIC = import.meta.env.VITE_STATIC === '1';

export default function Home() {
  const [params] = useSearchParams();
  const [starting, setStarting] = useState(false);

  // O Tally redireciona para cá com as pontuações no endereço (?n=…&i=…&e=…&s=…).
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
          Este diagnóstico leva poucos minutos. Ao final, você verá o seu resultado em cada uma das três dimensões,
          em uma escala de 3 (baixo nível de mindset global) a 12 (alto nível de mindset global).
        </p>
      </Intro>

      <div className="start-card">
        <div>
          <h2 className="start-card__title">Pronto para começar?</h2>
          <p>Responda com sinceridade: não existem respostas certas ou erradas.</p>
        </div>
        {TALLY_FORM_URL ? (
          <button type="button" className="btn btn--primary btn--lg" onClick={start} disabled={starting}>
            {starting ? 'Abrindo o questionário…' : 'Iniciar diagnóstico'}
          </button>
        ) : (
          <p className="notice notice--error" role="alert">O link do questionário ainda não foi configurado.</p>
        )}
      </div>
    </section>
  );
}
