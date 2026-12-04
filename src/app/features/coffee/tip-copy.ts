// SCRUM-249 placeholder: every user-facing word of the coffee tip lives here, taken as-is from
// the SCRUM-158 canvas. The dialogue pass replaces these strings without touching templates.
// Canon: the gold star is Rigby's own, for graduating top of his class at Teddy Bear School.
// It is never given to anyone. Never call a tip a donation.
import type { TipErrorType } from './tip-contract';

export const TIP_COPY = {
  section: {
    heading: 'Buy James a coffee',
    intro: "Enjoyed the portfolio? Skip the contest and send a coffee James's way.",
    legend: 'How many coffees?',
    other: 'Other',
    otherLabel: 'Amount in dollars',
    otherHint: 'Whole dollars, $3 to $500.',
    otherError: 'Enter a whole-dollar amount from $3 to $500.',
    noteLabel: 'Leave James a note',
    noteOptional: '(optional)',
    notePlaceholder: 'Loved the cookie hunt…',
    notice: 'Tips are voluntary and non-refundable, except for mistakes.',
    noticeLink: 'See Terms',
    go: (dollars: number) => `Continue to secure checkout · $${dollars}`,
    invalid: 'Enter an amount from $3 to $500',
    busy: 'Opening secure checkout…',
    busyStatus: 'Opening Stripe checkout. You can still close this drawer.',
    secure:
      'Secure checkout by Stripe. Card details never touch djamespoer.com. The charge shows as DJAMESPOER.COM.',
    countLeft: (left: number) => `(${left} left)`,
    countNear: (left: number) =>
      left === 0
        ? 'The note is at the 280-character limit.'
        : left <= 10
          ? '10 characters or fewer left.'
          : '20 characters or fewer left.',
  },
  errors: {
    rate_limited: "That's a lot of coffee. Try again in a minute.",
    unavailable: "Checkout isn't available right now. Please try again later.",
    invalid_request: 'Check the amount and note, then try again.',
    not_found: "Checkout isn't available right now. Please try again later.",
  } satisfies Record<TipErrorType, string>,
  thanks: {
    eyebrow: 'Payment confirmed',
    heading: 'Thanks for the coffee!',
    status: 'Your tip went through. Stripe is emailing your receipt.',
    rigbyLine: '“Thank you for the coffee!!!”',
    // James's addition (SCRUM-158 comment 10656), shown in italics.
    rigbyAside:
      "(psst… just one teeny sip for me. They don't call me Rigby Decaf Poer for nothing. Shhh, don't tell James!)",
    rigbyCanon: 'Rigby Decaf Poer: top of his class at Teddy Bear School. Certified Gold Star.',
    refund: 'Tips are non-refundable except for mistakes. Charged twice or the wrong amount? Email',
    refundWindow: 'within 30 days.',
    home: 'Back to the portfolio',
  },
  confirming: {
    heading: 'Still confirming…',
    status: "Stripe hasn't confirmed your tip yet. This usually takes a few seconds.",
    slow: 'Your receipt email from Stripe is the final word. If it arrives, your tip went through.',
  },
  failed: {
    heading: "Payment didn't go through",
    status: 'No charge was made. Your card may have been declined, or the checkout timed out.',
    retry: 'Try again',
    home: 'Back to the portfolio',
  },
  cancelled: {
    heading: 'No coffee this time',
    status: 'You left checkout, so no charge was made. Maybe next time!',
    back: 'Back to the coffee',
    home: 'Back to the portfolio',
  },
  support: 'djamespoer@djamespoer.com',
} as const;
