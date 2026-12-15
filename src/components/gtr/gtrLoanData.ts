export type GtrBracketTier = 'TIER_1' | 'TIER_2' | 'TIER_3' | 'ERROR_BAILOUT';

export interface GtrExamResult {
  score: number;
  survivalSeconds: number;
  beaconsCollected: number;
  crashed: boolean;
  tier: GtrBracketTier;
}

export const FIXED_STARTER_LOAN_PRINCIPAL = 25000;

export interface GtrBracketInfo {
  tier: GtrBracketTier;
  code: string;
  title: string;
  scoreRangeLabel: string;
  principal: number;
  dailyInterestRate: number;
  clerkName: string;
  clerkQuote: string;
  summary: string;
}

export function getGtrTierFromScore(score: number): GtrBracketTier {
  if (score <= 0) return 'ERROR_BAILOUT';
  if (score <= 10) return 'TIER_1';
  if (score <= 20) return 'TIER_2';
  return 'TIER_3';
}

export const GTR_BRACKETS: Record<GtrBracketTier, GtrBracketInfo> = {
  ERROR_BAILOUT: {
    tier: 'ERROR_BAILOUT',
    code: '0.85% / DAY',
    title: 'Terminal Crash Interest Rate',
    scoreRangeLabel: 'Rebooted (0 pts)',
    principal: FIXED_STARTER_LOAN_PRINCIPAL,
    dailyInterestRate: 0.0085,
    clerkName: 'Clerk Vex (Gate 04 Underwriting)',
    clerkQuote:
      '"Woohoo, great job crashing straight into Gate 04—you literally panicked the terminal. Here’s your 25,000 cr starter loan anyway, plus way too much interest for you."',
    summary:
      'Fixed 25,000 cr Republic starter loan unlocked post-reboot with a steep 0.85%/day penalty rate.',
  },
  TIER_1: {
    tier: 'TIER_1',
    code: '0.65% / DAY',
    title: 'Barely-Passed Interest Rate',
    scoreRangeLabel: 'Score 0–10',
    principal: FIXED_STARTER_LOAN_PRINCIPAL,
    dailyInterestRate: 0.0065,
    clerkName: 'Clerk Vex (Gate 04 Underwriting)',
    clerkQuote:
      '"Woohoo, great job! You passed... barely. Here’s your 25,000 cr starter loan—and way too much interest for you."',
    summary:
      'Fixed 25,000 cr Republic starter loan issued at a heavy 0.65%/day interest rate.',
  },
  TIER_2: {
    tier: 'TIER_2',
    code: '0.40% / DAY',
    title: 'Standard Republic Interest Rate',
    scoreRangeLabel: 'Score 10–20',
    principal: FIXED_STARTER_LOAN_PRINCIPAL,
    dailyInterestRate: 0.004,
    clerkName: 'Clerk Vex (Gate 04 Underwriting)',
    clerkQuote:
      '"Clean run, pilot. Not quite highlight-reel material, so I’m stamping your 25,000 cr starter loan at the standard 0.40%/day rate."',
    summary:
      'Fixed 25,000 cr Republic starter loan issued at the standard 0.40%/day commercial rate.',
  },
  TIER_3: {
    tier: 'TIER_3',
    code: '0.20% / DAY',
    title: 'Clerk’s Fan Club Discount Rate',
    scoreRangeLabel: 'Score 20–30+',
    principal: FIXED_STARTER_LOAN_PRINCIPAL,
    dailyInterestRate: 0.002,
    clerkName: 'Clerk Vex (Gate 04 Underwriting)',
    clerkQuote:
      '"Wait—you cleared 20+ through that meteor storm?! Huge fan. Take your 25,000 cr starter loan at half interest before my supervisor checks the logs."',
    summary:
      'Fixed 25,000 cr Republic starter loan discounted to 0.20%/day because the Gate 04 clerk is a fan of your flight score.',
  },
};
