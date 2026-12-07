import { getArticleSummary } from '../../content/articles';
import type { Article } from './article.model';

export const ARTICLE: Article = {
  ...getArticleSummary('flex'),
  body: `<p>I don't want to brag, but if you can beat me then bring it!</p>
<p>Actually, upon further reflection, I absolutely want to brag.</p>
<p>There are moments in engineering when humility is appropriate. There are moments when quiet reflection upon one's accomplishments demonstrates maturity, professionalism, and emotional intelligence.</p>
<p>This is not one of those moments.</p>
<p>Ladies and gentlemen, feast your eyeballs upon the following:</p>
<table class="article-score-table"><caption>Thingamajob Lighthouse results</caption><thead><tr><th scope="col">Lighthouse category</th><th scope="col">Desktop</th><th scope="col">Mobile</th></tr></thead><tbody><tr><th scope="row">Performance</th><td>100</td><td>100</td></tr><tr><th scope="row">Accessibility</th><td>100</td><td>100</td></tr><tr><th scope="row">Best Practices</th><td>100</td><td>100</td></tr><tr><th scope="row">SEO</th><td>100</td><td>100</td></tr><tr><th scope="row">Agentic Browsing</th><td>4/4</td><td>4/4</td></tr></tbody></table>
<p>That's not a typo. That's not a Photoshop exercise. That's not a glorified HTML document containing a photograph of a houseplant and the words “Coming Soon.”</p>
<p>That's Thingamajob, running in production on djamespoer.com, measured using Chrome DevTools Lighthouse on December 7, 2026.</p>
<p>Mobile AND desktop.</p>
<p>Please allow me a brief moment to be insufferable.</p>
<p>...</p>
<p>Thank you.</p>
<h2>Flexbox: Because apparently things should line up.</h2>
<p>There was a time when building a website involved tables, transparent GIFs, and the occasional sacrifice to whichever deity governed Internet Explorer.</p>
<p>We've come a long way.</p>
<p>Today, we have Flexbox, CSS Grid, container queries, sophisticated design systems, modern application frameworks, and enough browser capabilities to make a front-end engineer from 2003 spontaneously combust.</p>
<p>We also have websites that take eleven seconds to display a paragraph.</p>
<p>How?</p>
<p>How did we acquire all this extraordinary technology and somehow end up with websites that require the computational resources of a small Scandinavian nation to tell us whether a restaurant is open?</p>
<p>We've confused capability with obligation. Just because a browser CAN download, parse, compile, execute, hydrate, animate, track, personalize, and otherwise interrogate the living daylights out of a visitor doesn't mean it should do all of that before showing them something useful.</p>
<p>The browser is not your personal supercomputer.</p>
<p>It's somebody else's phone.</p>
<h2>Flex Bots: Artificial intelligence meets unreasonable expectations.</h2>
<p>The development of djamespoer.com involves multiple AI agents working alongside a decidedly organic product owner, architect, and professional pain in the posterior.</p>
<p>That would be James.</p>
<p>The agents are capable of extraordinary things. They can analyze architecture, generate code, identify defects, implement features, and occasionally explain at tremendous length why the thing they just broke is technically working as intended.</p>
<p>Managing artificial intelligence is an adventure.</p>
<p>Imagine assembling a team of extraordinarily intelligent engineers who have read most of the internet but periodically need to be reminded which building they work in.</p>
<p>Now give them GitHub, Jira, a production application, and a boss who considers 99 out of 100 a bug report.</p>
<p>Welcome to the laboratory.</p>
<p>Artificial intelligence accelerates engineering. It doesn't eliminate the need for engineering judgment. Someone still has to establish the architecture, define the standards, challenge the assumptions, evaluate the results, and occasionally retrieve a solution from the jaws of its own cleverness.</p>
<p>AI is an incredibly powerful tool.</p>
<p>So is a chainsaw.</p>
<p>Neither should be permitted to improvise extensively on your kitchen cabinetry.</p>
<h2>The last point is a spiteful little bastard.</h2>
<p>Getting a respectable Lighthouse score is one thing.</p>
<p>Getting a perfect score is another.</p>
<p>Getting a perfect mobile score on a genuinely functional application, without abandoning its functionality, is where the entertainment begins.</p>
<p>The closer you get to perfection, the smaller and more elusive the problems become.</p>
<p>An icon library. A stylesheet. An analytics beacon. A resource arriving at the wrong moment. JavaScript getting a little too enthusiastic about introducing itself.</p>
<p>During the optimization of Thingamajob, we discovered that 37 icons had congregated inside the main JavaScript bundle like relatives who had arrived for Thanksgiving and refused to leave.</p>
<p>We split them into individual resources associated with the components that actually needed them.</p>
<p>The main JavaScript bundle dropped from 552 KB to 429 KB. Its transferred size dropped from 146 KB to 116 KB.</p>
<p>Nobody lost an icon.</p>
<p>Nobody had to sacrifice a feature.</p>
<p>We simply stopped inviting the entire extended family to every page load.</p>
<p>Then we turned our attention to rendering priorities. The first screen received priority. Subsequent carousel slides and below-the-fold content were deferred. Application hydration was moved out of the initial rendering path. Analytics stopped elbowing its way to the front of the line.</p>
<p>We even experimented with removing inlined critical CSS.</p>
<p>That made mobile performance WORSE.</p>
<p>So we put it back.</p>
<p>That's engineering. Hypothesize, measure, evaluate, correct. The computer doesn't award points for how sophisticated your explanation sounds.</p>
<p>It remains magnificently indifferent to your feelings.</p>
<h2>First impressions shouldn't require a progress bar.</h2>
<p>Here are some additional numbers from the December 7 measurements:</p>
<p><strong>Mobile:</strong></p>
<ul><li>First Contentful Paint: 1.0 seconds</li><li>Largest Contentful Paint: 1.7 seconds</li></ul>
<p><strong>Desktop:</strong></p>
<ul><li>First Contentful Paint: 0.4 seconds</li><li>Largest Contentful Paint: 0.8 seconds</li><li>Speed Index: 0.7 seconds</li><li>Total Blocking Time: 0 milliseconds</li><li>Cumulative Layout Shift: 0.006</li></ul>
<p>Zero milliseconds of Total Blocking Time.</p>
<p>I have spent longer deciding whether to capitalize the word “zero” than the recorded desktop blocking time.</p>
<p>The optimization work also reduced Thingamajob's prerendered HTML from 173 KB to 114 KB.</p>
<p>But this isn't an exercise in building the digital equivalent of an empty cardboard box.</p>
<p>We're delivering an Angular application with an interactive AI-powered hiring tool, evidence-backed professional evaluations, tailored résumé generation, adaptive design systems, an immersive Living Themes system that transforms the visual atmosphere of the entire website, and a broader ecosystem that includes passwordless authentication, moderated discussions, payment processing, immersive visual experiences, and original editorial content.</p>
<p>We've even integrated real payment processing so you can buy me a coffee. Because apparently building an enterprise-grade digital ecosystem is easier than convincing the coffee industry to adopt an open-source licensing model.</p>
<p>Besides, caffeine remains the only dependency in this entire architecture that I refuse to optimize out.</p>
<p>The challenge isn't making nothing load quickly.</p>
<p>Nothing is exceptionally good at loading quickly.</p>
<p>The challenge is making SOMETHING load quickly.</p>
<h2>Accessibility is not the vegetables on your engineering dinner plate.</h2>
<p>There's a disturbing tendency to treat accessibility as something that must be consumed before dessert.</p>
<p>Get the exciting stuff built. Make it pretty. Add the cool features. Then, sometime before launch, summon an accessibility specialist to sprinkle some ARIA attributes over the proceedings.</p>
<p>That's backwards.</p>
<p>Semantic HTML, keyboard navigation, meaningful focus management, appropriate contrast, responsive layouts, and thoughtful interaction design are foundational engineering concerns.</p>
<p>They're not accommodations stapled onto a finished product.</p>
<p>And before somebody charges into the comments wearing their Certified Internet Pedant sash, no, a Lighthouse accessibility score of 100 does not establish complete WCAG conformance.</p>
<p>We know.</p>
<p>Automated testing cannot replace human judgment, manual evaluation, or testing with assistive technologies.</p>
<p>But that doesn't make automated testing meaningless. It makes it one component of a larger commitment to quality.</p>
<p>A perfect score is not permission to stop caring.</p>
<p>It's permission to stop tolerating the defects you already know how to find.</p>
<h2>What happens when you get to 100?</h2>
<p>You make it the floor.</p>
<p>Not the ceiling. Not the aspirational goal printed on a motivational poster featuring a mountain climber. Not the number you put in a presentation while quietly hoping nobody opens DevTools.</p>
<p>The floor.</p>
<p>The engineering agents working on djamespoer.com now have a documented Lighthouse benchmark and a corresponding set of architectural guardrails.</p>
<p>Below 100?</p>
<p>Investigate it.</p>
<p>Something regressed?</p>
<p>Fix it.</p>
<p>A new feature threatens the performance of the application?</p>
<p>Engineer a better implementation.</p>
<p>Nobody is suggesting that Lighthouse is the ultimate arbiter of software quality. Scores can vary with testing conditions, and a laboratory measurement is not the same thing as every visitor's real-world experience.</p>
<p>But having an imperfect measuring instrument is not a compelling argument for having no standards whatsoever.</p>
<p>A ruler cannot tell you whether a house is beautiful.</p>
<p>It can, however, tell you whether you've cut the damned board too short.</p>
<h2>Flex.</h2>
<p>Here's where things get interesting.</p>
<p>I hereby issue an internationally recognized, professionally sanctioned, scientifically questionable, playground-certified DOUBLE DOG DARE.</p>
<p>To every front-end engineer, UX engineer, architect, designer, development agency, technology consultancy, enterprise engineering department, startup, hyperscaler, and basement-dwelling wizard reading this:</p>
<figure class="editorial-pullquote"><blockquote><p><strong>Show me your scores.</strong></p></blockquote></figure>
<p>Not your marketing brochure.</p>
<p>Not your design mockup.</p>
<p>Not your staging environment with half the functionality disabled.</p>
<p>Not a screenshot from the desktop-only test you ran six months ago during a particularly auspicious alignment of the planets.</p>
<p>Show me a real, publicly accessible production application.</p>
<p>Run Lighthouse on mobile and desktop. Use a clean browser profile with extensions disabled. Show all four scored categories, and include the Agentic Browsing results if your Lighthouse version supports them.</p>
<p>Include the URL, the date, the Lighthouse version, and your reports.</p>
<p>Tell us what your application actually does.</p>
<p>And if you've achieved perfection, BRAG ABOUT IT.</p>
<p>Tell us how you did it. Tell us what you learned. Tell us which supposedly insignificant little dependency nearly drove you to abandon civilization and raise goats.</p>
<p>Let's celebrate exceptional engineering instead of endlessly celebrating the announcement of exceptional engineering.</p>
<p>There is absolutely no shortage of people telling us what artificial intelligence, modern frameworks, and contemporary design systems are capable of.</p>
<p>I'd rather see what you've built.</p>
<p>Can you beat 100?</p>
<p>Mathematically, that's going to be a bit of a pickle.</p>
<p>But you can build something more complex. Something more beautiful. Something more useful. Something faster within the benchmark. Something that raises the standard for the rest of us.</p>
<p>And if you do, I'll applaud you.</p>
<p>Then I'll open my editor.</p>
<p>Because apparently I have a problem.</p>
<p>And while we're issuing challenges, here's one more.</p>
<p>If you can match those scores on a comparable production application, you've earned my respect.</p>
<p>If you can't, perhaps you've earned me a coffee.</p>
<p>Conveniently, there's a button for that.</p>
<p>Consider it a voluntary contribution to the ongoing research into how much caffeine one human requires to supervise an entire department of artificial intelligence.</p>
<p>Early findings suggest the number is not zero.</p>
<p>Unlike our desktop Total Blocking Time.</p>
<hr>
<p><strong>Flexbox. Flex Bots. Flex.</strong></p>
<p>The layout is flexible.</p>
<p>The bots are flexible.</p>
<p>The standard isn't.</p>
<p><strong>And that's my flex.</strong></p>
<p><strong>Bring it.</strong></p>`,
  coffeeTip: true,
  sources: [
    {
      label: 'December 7 Lighthouse benchmark for Thingamajob',
      url: 'https://github.com/mentalnote74/djamespoer.com/pull/135',
    },
    {
      label: 'Icon bundle optimization',
      url: 'https://github.com/mentalnote74/djamespoer.com/pull/126',
    },
  ],
};

