import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HiringBrief } from './hiring-brief';

describe('HiringBrief', () => {
  it('renders a strength-only brief and emits the available actions', async () => {
    await TestBed.configureTestingModule({ imports: [HiringBrief], providers: [provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(HiringBrief);
    const strengths = Array.from({ length: 6 }, (_, index) => ({
      text: 'Qualification ' + (index + 1),
      why: index === 0 ? 'James built accessible apps at EXL.' : null,
      evidence: index === 0 ? [{ id: 'exl', label: 'EXL LifePRO', href: '/case-studies/exl' }] : [],
    }));
    fixture.componentRef.setInput('card', {
      verdict: 'Yes, James can do this job.',
      met: strengths.length,
      strengths,
      learnerNote: 'He learned on the job.',
      jobTitle: 'Engineer',
      company: 'Example',
    });
    fixture.componentRef.setInput('canDownload', true);
    fixture.componentRef.setInput('canRestart', true);
    let downloads = 0;
    let restarts = 0;
    fixture.componentInstance.download.subscribe(() => downloads++);
    fixture.componentInstance.restart.subscribe(() => restarts++);
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('h2')?.textContent).toBe('Yes, James can do this job.');
    expect(root.textContent).toContain("6 of this role's qualifications are backed by his work.");
    expect(root.querySelector('article > ul')?.children.length).toBe(5);
    expect(root.querySelector('details summary')?.textContent).toBe('Show all 6');
    expect(root.querySelector('details li strong')?.textContent).toBe('Qualification 6');
    expect(root.querySelector('a[href^=mailto]')?.getAttribute('href')).toContain('Engineer%20at%20Example');
    expect(root.querySelector('.strength-why')?.textContent).toContain('James built accessible apps at EXL.');
    expect(root.querySelector('.strength-evidence a')?.getAttribute('href')).toBe('/case-studies/exl');
    const [download, restart] = root.querySelectorAll('button');
    download.click();
    restart.click();
    expect([downloads, restarts]).toEqual([1, 1]);
  });
});
