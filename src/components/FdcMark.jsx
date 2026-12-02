const LOGO_URL = (import.meta.env.VITE_LOGO_URL || '').trim();

/** FDC wordmark (text). Set VITE_LOGO_URL to use the official logo file instead. */
export default function FdcMark({ light = false }) {
  if (LOGO_URL) return <img src={LOGO_URL} alt="Fundação Dom Cabral" className="fdc-mark__img" />;
  return (
    <span className={`fdc-mark${light ? ' fdc-mark--light' : ''}`}>
      <span className="fdc-mark__letters">FDC</span>
      <span className="fdc-mark__name">Fundação<br />Dom<br />Cabral</span>
    </span>
  );
}
