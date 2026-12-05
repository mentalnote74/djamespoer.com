// Every user-facing word of the coffee tip lives here (SCRUM-249 copy pass, approved by James
// 2026-12-04). Refund facts follow SCRUM-158 section 6.
// Canon: the gold star is Rigby's own, for graduating top of his class at Teddy Bear School.
// It is never given to anyone. Never call a tip a donation.
import type { TipErrorType } from './tip-contract';

export const TIP_COPY = {
  section: {
    heading: 'Buy James a coffee',
    intro: 'Liked what you saw? Skip the speed contest and buy James a coffee instead.',
    legend: 'How big a coffee?',
    other: 'Other',
    otherLabel: 'Amount in dollars',
    otherHint: 'Whole dollars from $3 to $500.',
    otherError: 'Enter a whole-dollar amount from $3 to $500.',
    noteLabel: 'Leave James a note',
    noteOptional: '(optional)',
    notePlaceholder: 'Loved the cookie hunt…',
    notice: 'Tips are voluntary and non-refundable, except for mistakes.',
    noticeLink: 'Refund details',
    go: (dollars: number) => `Continue to secure checkout · $${dollars}`,
    invalid: 'Enter an amount from $3 to $500',
    busy: 'Opening secure checkout…',
    busyStatus: 'Opening Stripe checkout. You can still close this drawer.',
    secure:
      'Stripe handles the payment, so your card details never touch djamespoer.com. Your statement will show DJAMESPOER.COM.',
    countLeft: (left: number) => `(${left} left)`,
    countNear: (left: number) =>
      left === 0
        ? 'The note is at the 280-character limit.'
        : left <= 10
          ? '10 characters or fewer left.'
          : '20 characters or fewer left.',
  },
  errors: {
    rate_limited: "Easy there, that's a lot of coffee. Try again in a minute.",
    unavailable: "Checkout isn't available right now. Please try again later.",
    invalid_request: 'Check the amount and note, then try again.',
    not_found: "Checkout isn't available right now. Please try again later.",
  } satisfies Record<TipErrorType, string>,
  thanks: {
    eyebrow: 'Payment confirmed',
    heading: 'Thanks for the coffee!',
    status: 'Your tip went through. Stripe is emailing your receipt.',
    rigbyLine: '“Thank you for the coffee!!! James is going to love it.”',
    // James's addition (SCRUM-158 comment 10656), shown in italics.
    rigbyAside:
      "(psst… just one teeny sip for me. They don't call me Rigby Decaf Poer for nothing. Shhh, don't tell James!)",
    rigbyCanon:
      'Rigby Decaf Poer: top of his class at Teddy Bear School, and the gold star to prove it.',
    refund: 'Charged twice or the wrong amount? Email',
    refundWindow: 'within 30 days and James will make it right. Otherwise, tips are non-refundable.',
    home: 'Back to the portfolio',
  },
  confirming: {
    heading: 'Still confirming…',
    status: "Stripe hasn't confirmed your tip yet. This usually takes a few seconds.",
    slow: 'Your receipt email from Stripe is the final word. If it arrives, your tip went through.',
  },
  failed: {
    heading: "Payment didn't go through",
    status: 'No charge was made. Your card may have been declined, or checkout timed out.',
    retry: 'Try again',
    home: 'Back to the portfolio',
  },
  cancelled: {
    heading: 'No coffee this time',
    status: 'You left checkout, so nothing was charged. The offer stands.',
    back: 'Try again',
    home: 'Back to the portfolio',
  },
  support: 'djamespoer@djamespoer.com',
} as const;
