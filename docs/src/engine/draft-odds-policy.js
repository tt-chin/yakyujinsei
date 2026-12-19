// UX-TELEGRAPH-01: the nomination odds shown under the draft buttons. Pure: reads no game state and draws nothing.
// runDraftRule (amateur-career.js) draws score = overall + max(0, 22 - age) * 2 + ri(-4, 4) and nominates when the
// score is 37 or more (37-41 is a development nomination). The 9 values of ri(-4, 4) are equally likely, so the odds
// are the share of them that reach 37. tests/draft-odds-policy.test.mjs runs the real runDraftRule for every value.
export const DRAFT_SCORE_SPREAD = 4;
export const DRAFT_NOMINATION_SCORE = 37;

export function draftOdds({ overall, age }) {
  const base = Number(overall) + Math.max(0, 22 - Number(age)) * 2;
  let hits = 0;
  for (let k = -DRAFT_SCORE_SPREAD; k <= DRAFT_SCORE_SPREAD; k++) if (base + k >= DRAFT_NOMINATION_SCORE) hits++;
  return Math.round(hits * 100 / (DRAFT_SCORE_SPREAD * 2 + 1));
}
