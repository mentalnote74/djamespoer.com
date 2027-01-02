// Generated snapshot. Do not edit dates independently.
import type { ScrumBrief } from './brief.model';
export const DAILY_SCRUM_BRIEF: ScrumBrief = {
  "date": "2027-01-02",
  "sections": [
    {
      "heading": "Buildometer reconciliation (system receipt)",
      "paragraphs": [
        "djamespoer.com known scope (Jira SCRUM): 800 shipped / 1201 total; 401 remaining (66.6%).",
        "Progress observed at 2026-12-26T15:01:18.274Z. Last checked 2027-01-02T15:01:11.131Z. Status: checked. Recalculated from Jira; no change since the last observation."
      ]
    },
    {
      "heading": "Recently shipped",
      "paragraph": "Production version 2027.01.01-6 now matches main at 76c639e. The referral release adds Text and Copy link alongside Email, allowing a card to be created without a recipient email for those delivery choices, and corrects the absent-email fallback. Physical SMS handoff and actual recipient use remain unverified."
    },
    {
      "heading": "Validated and learned",
      "paragraph": "The release record reports 658 application and 19 referral API tests passing, local build and type checks, and mocked responsive flows at 390, 768 and 1280 pixels. Successful exact-head unit and release-tag jobs were independently checked. Production version matching establishes the deployed public revision; it does not by itself verify every live referral interaction or recipient delivery. A related release test now derives its year from the stored brief date, avoiding a fixed-year rollover failure."
    },
    {
      "heading": "Current focus",
      "paragraph": "Job discovery is being prioritized ahead of wider submission automation. Engineering now has a private source capture whose hash matches the serving bridge, clearing the missing-source dependency. The first bounded change is resolving mirrored job links to exact employer application routes and full descriptions, using 21 held leads as the acceptance set. The capture is a reference baseline; the resolver has not yet shipped."
    },
    {
      "heading": "Why it matters",
      "paragraph": "A job hint becomes useful only when it resolves to a verifiable opening with enough evidence to assess fit. Testing the held cases against the captured live baseline should expose retrieval gaps without replacing the serving bridge wholesale or confusing draft integration coverage with successful live retrieval."
    },
    {
      "heading": "Next meaningful step",
      "paragraph": "Implement and independently review the bounded resolver against the held-lead set, preserving existing identities, access boundaries and rollback evidence. Complete live referral acceptance separately from the already passing mocked tests, including the actual device handoff and delivery outcome. Protected packet review continues to require exact approved files, public-card verification and scoped authorization before any employer action."
    }
  ],
  "provenance": {
    "sourceCommit": "76c639e2243c61b9f9bcba49491635bd8abea886",
    "generatorCommit": "76c639e2243c61b9f9bcba49491635bd8abea886",
    "evidenceSha256": "7d8293e9eda3fd5fa394f9d672977b9f399e3016084e15df11a35c2ddbf6b559",
    "method": "ChatGPT-authored Jira publication payload copied unchanged; optional canonical reconciliation system receipt precedes authored sections.",
    "reportingWindow": {
      "after": "2027-01-01T08:39:09.253-0500",
      "cutoff": "2027-01-02T08:59:33.739-0500"
    },
    "sources": [
      "https://djamespoer.atlassian.net/browse/SCRUM-57?focusedCommentId=16055",
      "https://djamespoer.com/data/buildometer-reconciliation.json"
    ]
  }
};
