import { useEffect, useState } from 'react';

/**
 * Gráfico de barras verticais (HTML/CSS) com a pontuação de cada capital na
 * escala original do questionário (3 a 12), eixo de 0 a 12.
 */
export default function BarChart({ bars, max = 12, ticks = [0, 3, 6, 9, 12] }) {
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <figure className="bars" aria-label={bars.map((b) => `${b.label}: ${b.value} de ${max}`).join('; ')}>
      <div className="bars__plot" role="img" aria-hidden="true">
        <div className="bars__axis">
          {[...ticks].reverse().map((t) => (
            <span key={t} style={{ bottom: `${(t / max) * 100}%` }}>{t}</span>
          ))}
        </div>
        <div className="bars__area">
          {ticks.map((t) => (
            <span key={t} className="bars__grid" style={{ bottom: `${(t / max) * 100}%` }} />
          ))}
          {bars.map((b) => (
            <div className="bars__col" key={b.label}>
              <div className="bars__track">
                <div
                  className="bars__fill"
                  style={{ height: grown ? `${(b.value / max) * 100}%` : '0%', background: b.color }}
                >
                  <span className="bars__value">{b.value}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="bars__labels" aria-hidden="true">
        <span />
        {bars.map((b) => (
          <span key={b.label}>{b.label}</span>
        ))}
      </div>
      <figcaption className="sr-only">
        <table>
          <caption>Pontuação por capital (escala de 3 a 12)</caption>
          <tbody>
            {bars.map((b) => (
              <tr key={b.label}>
                <th scope="row">{b.label}</th>
                <td>{b.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  );
}
