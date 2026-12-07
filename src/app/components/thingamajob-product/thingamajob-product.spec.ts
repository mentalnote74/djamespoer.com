import { DeferBlockState, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { routes } from '../../app.routes';

describe('Thingamajob case study integration', () => {
  it('uses the same evaluator and preserves the case-study context and page heading', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    const harness = await RouterTestingHarness.create('/thingamajob');
    const root = harness.routeNativeElement!;
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    // SCRUM-286: the page h1 says what Thingamajob is, not just its name.
    expect(root.querySelector('app-thingamajob-slide h1')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Thingamajob Evidence-backed hiring briefs',
    );
    expect(root.querySelector('app-thingamajob-slide p')?.textContent).toBe(
      'Truth before tailoring.',
    );
    expect(root.querySelector('app-thingamajob-slide a')).toBeNull();
    expect(root.querySelector('app-thingamajob app-jd-evaluation')).not.toBeNull();
    expect(root.querySelector('app-thingamajob-workflow')).toBeNull();
    expect(root.querySelector('iframe')).toBeNull();
    expect(root.querySelector('.product-introduction')?.textContent?.toLowerCase()).not.toContain(
      'ramp',
    );
    // The case study is below the fold and is not in the first paint.
    expect(root.querySelector('.case-study')).toBeNull();
    for (const block of await harness.fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    expect(root.querySelector('.case-study h2')?.textContent).toBe('How Thingamajob works');
    expect(root.querySelectorAll('.case-study h3')).toHaveLength(7);
    expect(root.querySelector('.case-study')?.textContent?.toLowerCase()).not.toContain('ramp');
    TestBed.inject(HttpTestingController).expectNone(() => true);
  });
});
