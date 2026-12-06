import type { EvaluationCard } from './hiring-brief';

/** Unedited public card from the December 6, 2026 production Rillet evaluation. */
export const SAMPLE_BRIEF = {
  "card": {
    "verdict": "Yes, James can do this job.",
    "met": 18,
    "strengths": [
      {
        "text": "Demonstrate speed, agency, and flexibility",
        "why": "James led the Vertex website through a compressed delivery and was recognized for meeting its deadline at TCC.",
        "evidence": [
          {
            "id": "tcc",
            "label": "TCC Software Solutions",
            "href": "/case-studies/tcc"
          }
        ]
      },
      {
        "text": "Take initiative by internalizing the mission, designing a strategy, and independently delivering strong results rather than waiting for assignments",
        "why": "James independently built djamespoer.com and directs its product strategy, implementation, validation, and acceptance.",
        "evidence": [
          {
            "id": "djamespoer",
            "label": "djamespoer.com",
            "href": "/work/djamespoer"
          }
        ]
      },
      {
        "text": "Deliver what matters to customers even when priorities differ from the original plan",
        "why": "James translated client workflows into working LifePRO interfaces and adapted Oregon designs based on usability findings.",
        "evidence": [
          {
            "id": "exl",
            "label": "EXL LifePRO",
            "href": "/case-studies/exl"
          },
          {
            "id": "tcc",
            "label": "TCC Software Solutions",
            "href": "/case-studies/tcc"
          }
        ]
      },
      {
        "text": "Build across product features, internal tools, and experiments, identifying useful opportunities and taking them from idea to something people can use",
        "why": "James built djamespoer.com as a production product laboratory, created Thingamajob, and implemented publication automation.",
        "evidence": [
          {
            "id": "djamespoer",
            "label": "djamespoer.com",
            "href": "/work/djamespoer"
          }
        ]
      },
      {
        "text": "Apply AI to practical problems through product features, internal tools, or prototypes, including automation and human review of agent actions",
        "why": "James built an LLM-powered evaluator, operates human-reviewed AI agents, and implemented production publication automation.",
        "evidence": [
          {
            "id": "djamespoer",
            "label": "djamespoer.com",
            "href": "/work/djamespoer"
          }
        ]
      },
      {
        "text": "Work closely with users to understand tasks, identify friction, and test whether a solution improves their work",
        "why": "James conducted Oregon usability studies and worked with district leaders to turn reporting needs into usable PowerSchool behavior.",
        "evidence": [
          {
            "id": "tcc",
            "label": "TCC Software Solutions",
            "href": "/case-studies/tcc"
          },
          {
            "id": "ips",
            "label": "Indianapolis Public Schools",
            "href": "/case-studies/ips"
          }
        ]
      },
      {
        "text": "Collaborate with engineers and domain experts to test behavior, catch failures, release reliable software, and improve it from usage and feedback",
        "why": "James collaborates across disciplines and uses tests, acceptance evidence, telemetry, and production verification to improve released software.",
        "evidence": [
          {
            "id": "tcc",
            "label": "TCC Software Solutions",
            "href": "/case-studies/tcc"
          },
          {
            "id": "djamespoer",
            "label": "djamespoer.com",
            "href": "/work/djamespoer"
          }
        ]
      },
      {
        "text": "Solve problems creatively by exploring alternatives and testing whether a better approach exists",
        "why": "James tested two Oregon design approaches and combined their strongest elements after usability evidence showed which interactions worked better.",
        "evidence": [
          {
            "id": "tcc",
            "label": "TCC Software Solutions",
            "href": "/case-studies/tcc"
          }
        ]
      },
      {
        "text": "Exercise strong interface-design judgment and explain choices that make an interface clear, considered, and satisfying",
        "why": "James designed LifePRO workflows and Buildometer, turning complex business and project data into clear, actionable interfaces.",
        "evidence": [
          {
            "id": "exl",
            "label": "EXL LifePRO",
            "href": "/case-studies/exl"
          },
          {
            "id": "buildometer",
            "label": "Buildometer",
            "href": "/buildometer"
          }
        ]
      },
      {
        "text": "Have solid coding fundamentals, including starting a working application, connecting it to an API, and debugging failures",
        "why": "James built djamespoer.com, integrated Stripe and OpenAI-backed functionality, and diagnosed a production automation failure.",
        "evidence": [
          {
            "id": "djamespoer",
            "label": "djamespoer.com",
            "href": "/work/djamespoer"
          }
        ]
      },
      {
        "text": "Recognize what makes a product good and have improved an interaction to make it clearer or easier to use",
        "why": "James redesigned mobile rows as cards on djamespoer.com and clarified dynamic form requirements and validation at IPS.",
        "evidence": [
          {
            "id": "ips",
            "label": "Indianapolis Public Schools",
            "href": "/case-studies/ips"
          }
        ]
      },
      {
        "text": "Take initiative, learn unfamiliar skills while building, and seek help when appropriate",
        "why": "James repeatedly learned new technology on the job and independently used it to deliver professional products and systems.",
        "evidence": [
          {
            "id": "tcc",
            "label": "TCC Software Solutions",
            "href": "/case-studies/tcc"
          },
          {
            "id": "djamespoer",
            "label": "djamespoer.com",
            "href": "/work/djamespoer"
          }
        ]
      },
      {
        "text": "Respond well to feedback by sharing unfinished work, asking questions, and improving results through other people's perspectives",
        "why": "James shared work across Agile teams and improved Oregon designs by incorporating usability findings and collaborator perspectives.",
        "evidence": [
          {
            "id": "tcc",
            "label": "TCC Software Solutions",
            "href": "/case-studies/tcc"
          }
        ]
      },
      {
        "text": "Be actively building with AI, trying new tools, carrying ideas through to working results, and having an app, agent, automation, or experiment to show",
        "why": "James builds Thingamajob with an OpenAI model and operates a multi-agent, human-in-the-loop development workflow.",
        "evidence": []
      },
      {
        "text": "Try new AI models, tools, and development approaches, returning working examples and informed judgments about their usefulness",
        "why": "James operates specialized AI agents and applies documented judgment about when to delegate, constrain, reject, or validate their output.",
        "evidence": []
      },
      {
        "text": "Design clear, usable AI interactions that let users understand answers, inspect sources, and retain control over subsequent actions",
        "why": null,
        "evidence": []
      },
      {
        "text": "Have hands-on AI work to present and informed opinions about AI tools based on pushing them in practice",
        "why": "James builds LLM products and multi-agent workflows and documents when AI output should be delegated, constrained, rejected, or reviewed.",
        "evidence": []
      },
      {
        "text": "Use AI to accelerate coding while being able to explain, test, validate, and improve the generated code",
        "why": "James directs AI-assisted development through tests, acceptance evidence, production validation, correction, and human approval.",
        "evidence": []
      }
    ],
    "learnerNote": "James has 23+ years of experience working with the web, including 15+ years of professional experience. Every job skill he has ever needed, he learned on the job, and his résumé shows he does it to a professional level, again and again.",
    "jobTitle": "Design Engineer",
    "company": "Rillet"
  },
  "title": "Design Engineer",
  "company": "Rillet",
  "date": "2026-12-06T23:10:41.713Z",
  "policy": "canonical-jd-v11"
} satisfies {
  card: EvaluationCard;
  title: string;
  company: string;
  date: string;
  policy: string;
};
