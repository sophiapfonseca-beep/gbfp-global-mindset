const BASE = import.meta.env.BASE_URL;

/** Official FDC logo: white version on purple backgrounds, colour version on light ones. */
export default function FdcMark({ light = false }) {
  return (
    <img
      src={`${BASE}brand/${light ? 'fdc-white' : 'fdc-color'}.png`}
      alt="Fundação Dom Cabral"
      className={`fdc-logo${light ? ' fdc-logo--light' : ''}`}
      width="760"
      height="170"
    />
  );
}
