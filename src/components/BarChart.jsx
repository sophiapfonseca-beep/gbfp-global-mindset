import { useEffect, useState } from 'react';

/**
 * Vertical bar chart (HTML/CSS) with each capital's score on the
 * questionnaire's original scale (3 to 12), axis from 0 to 12.
 */
export default function BarChart({ bars, max = 12, ticks = [0, 3, 6, 9, 12] }) {
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <figure className="bars" aria-label={bars.map((b) => `${b.label}: ${b.value} out of ${max}`).join('; ')}>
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
          <caption>Score per capital (scale from 3 to 12)</caption>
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
