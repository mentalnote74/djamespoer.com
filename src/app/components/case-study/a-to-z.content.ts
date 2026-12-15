import type { CaseStudy } from './case-study.model';

export const A_TO_Z_CASE_STUDY = {
  "title": "A–Z™ testing on djamespoer.com",
  "subtitle": "It's like an A/B tester only better",
  "introduction": [
    "A–Z™ lets me run usability tests in real time on the live portfolio, with real users and real content. A recruiter is deciding whether to interview me. An engineer is looking for the decisions behind a project. They’re both looking for evidence, and where they want to start is different.",
    "This page is part of the test. There are two versions of this case study. Both tell the same story, with the feedback poll in a different spot.\n"
  ],
  "sections": [
    {
      "heading": "The résumé link picks up where the résumé leaves off",
      "paragraphs": [
        "When I send a tailored résumé, it includes a tagged link to a portfolio view tailored to that application. If a role calls for Angular modernization and accessibility, the page puts that work up front. A reviewer can go straight from a claim on the résumé to the project that backs it up. The default homepage gives visitors who come directly a broader introduction.",
        "I can update the page after the résumé goes out. The link the reviewer already has leads to the revised content.\n"
      ]
    },
    {
      "heading": "A quick question while you’re here",
      "paragraphs": [
        "The homepage started with one question. Did you find what you needed? A quick yes or no counts on its own. An optional follow-up asks why you came, which helps me understand what you were trying to find.",
        "This case study asks whether I’ve made A–Z™ clear. As more people use the site, I’ll run different polls on different pages at the same time. A case study can ask whether a technical decision makes sense. An interactive demo can ask about something you just tried. You can answer with the experience still fresh, then get on with what you came to do.\n"
      ]
    },
    {
      "heading": "What makes it into the next release?",
      "paragraphs": [
        "If several reviewers came looking for accessibility work and couldn’t find it, that tells me where to look. If one visitor says, “You know what this page really needs? A bowling alley right here,” I’ll enjoy the suggestion. But a bowling alley will not be coming soon.",
        "Not all feedback is created equal. One report of a broken résumé link is enough to investigate. A few preferences about where the link belongs might give me something to test.",
        "Say I move the accessibility work higher on the page. I can show two placements to people coming in for the same kind of role and see how often they reach the work in each version. The poll helps me spot a problem. The controlled test helps me find out whether the change made the page easier to use.\n"
      ]
    },
    {
      "heading": "From real feedback to the next release",
      "paragraphs": [
        "It’s amazing what dynamic content and a quick question at the right moment can do. I can hear from real users while they’re doing what they came to do, then use that feedback to decide what’s worth changing.",
        "That’s where CI/CD closes the loop. I can ship a change, see how it holds up with real visitors, and use what I learn to shape the next release and the direction of the site without chasing phantoms.",
        "Instead of wondering “What if…?” I can test “What happens when…?”"
      ]
    }
  ]
} satisfies CaseStudy;
