import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { parseDirectParams } from '../../shared/direct.js';
import { Report, StateMessage } from './Result.jsx';

/**
 * /r — report built from the sums the Tally form sends in its redirect address
 * (see DIRECT_SUM_RANGE in shared/assessment.config.js).
 */
export default function Direct() {
  const [params] = useSearchParams();
  const parsed = useMemo(() => parseDirectParams(params), [params]);

  if (!parsed.ok) {
    return (
      <StateMessage title="We could not read your scores">
        This page expects the scores sent by the questionnaire. Please complete the assessment again, or contact the
        GBFP program team. ({parsed.problems.join('; ')})
      </StateMessage>
    );
  }
  return <Report data={{ ...parsed.data, submittedAt: new Date().toISOString() }} justProcessed={false} />;
}
