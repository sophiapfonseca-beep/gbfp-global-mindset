/**
 * Automatic, development-oriented interpretation of the scores.
 * All texts are editable here. The language is deliberately constructive:
 * results describe a current profile to develop — not a psychological
 * diagnosis, a norm-referenced ranking or a pass/fail judgement.
 */
import { DIMENSIONS, BALANCE_THRESHOLDS } from './assessment.config.js';
import { bandFor } from './scoring.js';

export const DIMENSION_INFO = {
  intellectual: {
    short: 'Knowledge of global business, cultures and world events, and the analytical capacity to use it.',
    bands: {
      emerging:
        'Your responses suggest that global business knowledge and cross-cultural understanding are areas still taking shape. This is a natural starting point, and one that responds quickly to structured learning and exposure.',
      developing:
        'You show a working base of global business knowledge and cultural awareness. Deepening it — especially around how industries, institutions and cultures differ across regions — will make your analysis more confident in international settings.',
      established:
        'You report a solid understanding of global industries, markets and cultural differences, and the ability to analyse complex international situations. This gives you a strong foundation for decisions that cross borders.',
      advanced:
        'You report a broad and well-integrated understanding of the global business environment, other cultures and world events. This is a clear asset for interpreting complex, ambiguous international contexts.',
    },
    strengths: [
      'Reading global industry and market dynamics to inform decisions',
      'Understanding how cultural and institutional contexts shape business',
      'Analysing complex, cross-border problems with a structured approach',
    ],
    development: [
      'Follow one international business outlet and one regional source outside your home market every week, and note implications for your sector.',
      'Pick two countries relevant to your work and map their business norms, regulatory environment and key players.',
      'Use GBFP case discussions to practise explaining how the same decision would play out in different cultural contexts.',
    ],
  },
  psychological: {
    short: 'Openness to diversity, curiosity, flexibility, appetite for challenge and adaptability across cultures.',
    bands: {
      emerging:
        'Your responses indicate that engaging with unfamiliar cultures and uncertain situations may currently feel demanding. Small, deliberate steps outside familiar settings are the most effective way to build comfort and confidence here.',
      developing:
        'You show openness to new experiences and other cultures, with room to grow in how readily you seek them out and adapt to them. Turning curiosity into regular practice will strengthen this dimension.',
      established:
        'You report genuine curiosity about other cultures, comfort with new experiences and a willingness to take on challenging international situations. This adaptability supports learning and performance in diverse contexts.',
      advanced:
        'You report a strong passion for diversity, a real appetite for adventure and high self-assurance in unfamiliar settings. This energy is a powerful driver of learning and adaptation in global roles.',
    },
    strengths: [
      'Curiosity and openness towards people from other cultures',
      'Willingness to take on unfamiliar and challenging situations',
      'Flexibility and composure when adapting to new contexts',
    ],
    development: [
      'Volunteer for one assignment or project this year that involves an unfamiliar market, team or culture.',
      'When something in another culture surprises you, write down three possible explanations before drawing conclusions.',
      'Seek out conversations, food, media and events from cultures you know least, and reflect on what you learned.',
    ],
  },
  social: {
    short: 'Ability to build trusting relationships, interact across cultures and influence stakeholders unlike yourself.',
    bands: {
      emerging:
        'Your responses suggest that building relationships with people from other cultures is an area to develop. Intentional practice in listening, asking questions and following up can make a rapid difference.',
      developing:
        'You show a foundation for working with people from different backgrounds. Expanding your international network and practising cross-cultural communication will help you build trust more quickly.',
      established:
        'You report a good ability to engage with people from other cultures, build trust and work collaboratively across differences. This supports effective teamwork and stakeholder relationships in global settings.',
      advanced:
        'You report strong intercultural empathy, ease in connecting with people unlike yourself and the ability to influence diverse stakeholders. This is a key enabler of leadership across borders.',
    },
    strengths: [
      'Building trust with people from different cultural backgrounds',
      'Communicating and collaborating effectively in diverse teams',
      'Developing and sustaining an international network',
    ],
    development: [
      'Use the GBFP cohort deliberately: schedule one-to-one conversations with colleagues from different countries or sectors.',
      'Before key cross-cultural meetings, prepare by learning about your counterparts’ communication and decision-making norms.',
      'Ask for feedback from an international colleague on how your communication style is perceived.',
    ],
  },
};

const OVERALL_TEXT = {
  emerging:
    'Your overall profile indicates that your Global Mindset is in an early stage of development. This is a valuable baseline: the program offers many opportunities to build knowledge, openness and international relationships in a short time.',
  developing:
    'Your overall profile shows a developing Global Mindset, with a foundation to build on. Focused effort on the areas highlighted below can strengthen your ability to work and lead across cultures.',
  established:
    'Your overall profile shows an established Global Mindset. You bring a solid combination of knowledge, openness and relational capability to international contexts, with specific areas where further growth will add value.',
  advanced:
    'Your overall profile shows an advanced Global Mindset. You report a strong combination of global knowledge, openness to other cultures and the ability to connect across differences. The focus now is on sustaining and leveraging these capabilities.',
};

const listNames = (names) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

export function interpret(scores) {
  const dims = DIMENSIONS.map((d) => ({
    id: d.id,
    label: d.label,
    score: scores[d.id],
    band: bandFor(scores[d.id]),
    short: DIMENSION_INFO[d.id].short,
    text: DIMENSION_INFO[d.id].bands[bandFor(scores[d.id]).id],
  }));

  const max = Math.max(...dims.map((d) => d.score));
  const min = Math.min(...dims.map((d) => d.score));
  const spread = Math.round((max - min) * 10) / 10;
  const highest = dims.filter((d) => d.score === max);
  const lowest = dims.filter((d) => d.score === min);
  const allEqual = spread === 0;

  let balance;
  if (spread <= BALANCE_THRESHOLDS.balanced) {
    balance = {
      type: 'balanced',
      label: 'Balanced profile',
      text: `Your three dimensions are closely aligned (a spread of ${spread} points). A balanced profile means knowledge, openness and relationships reinforce one another; development can be pursued evenly across all three.`,
    };
  } else if (spread <= BALANCE_THRESHOLDS.moderate) {
    balance = {
      type: 'moderate',
      label: 'Moderately uneven profile',
      text: `There is a moderate difference of ${spread} points between your highest and lowest dimensions. Your stronger areas can serve as a lever to develop the one that is comparatively less developed.`,
    };
  } else {
    balance = {
      type: 'uneven',
      label: 'Uneven profile',
      text: `There is a marked difference of ${spread} points between your highest and lowest dimensions. Because the three capitals work together, targeted attention to the lower one is likely to bring the greatest overall gain.`,
    };
  }

  const overallBand = bandFor(scores.overall);
  const summary = [OVERALL_TEXT[overallBand.id]];
  if (allEqual) {
    summary.push('Your scores are identical across the three dimensions, so no single capital stands out as a relative strength or priority.');
  } else {
    summary.push(
      `Your relatively strongest dimension is ${listNames(highest.map((d) => d.label))} (${max}), ` +
        `and the one with the most room for growth is ${listNames(lowest.map((d) => d.label))} (${min}).`,
    );
  }

  // Strengths: every dimension at "established" or above; if none, the relative highest.
  const strongDims = dims.filter((d) => d.score >= 60);
  const strengthSource = strongDims.length ? strongDims : allEqual ? [] : highest;
  const strengths = strengthSource
    .sort((a, b) => b.score - a.score)
    .flatMap((d) => DIMENSION_INFO[d.id].strengths.slice(0, strongDims.length ? 2 : 1).map((t) => ({ dimension: d.label, text: t })));
  const strengthsNote = strongDims.length
    ? null
    : 'None of your dimensions is yet in the “Established” range; the points below reflect your relative strengths, which are a good starting point to build on.';

  // Development: lowest dimension(s) first, then any other dimension below 60.
  const devDims = [...new Map([...(allEqual ? dims : lowest), ...dims.filter((d) => d.score < 60)].map((d) => [d.id, d])).values()];
  const development = devDims.flatMap((d, i) =>
    DIMENSION_INFO[d.id].development.slice(0, i === 0 || allEqual ? 3 : 2).map((t) => ({ dimension: d.label, text: t })),
  );

  return { overallBand, dims, highest, lowest, allEqual, balance, summary, strengths, strengthsNote, development };
}
