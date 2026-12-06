import { TestBed } from '@angular/core/testing';
import { HiringBrief } from './hiring-brief';

describe('HiringBrief', () => {
  it('renders a strength-only brief and emits the available actions', async () => {
    await TestBed.configureTestingModule({ imports: [HiringBrief] }).compileComponents();
    const fixture = TestBed.createComponent(HiringBrief);
    const strengths = Array.from({ length: 6 }, (_, index) => `Qualification ${index + 1}`);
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
    expect(root.querySelector('details li')?.textContent).toBe('Qualification 6');
    expect(root.querySelector('a')?.getAttribute('href')).toContain('Engineer%20at%20Example');
    const [download, restart] = root.querySelectorAll('button');
    download.click();
    restart.click();
    expect([downloads, restarts]).toEqual([1, 1]);
  });
});
