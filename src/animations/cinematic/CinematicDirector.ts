
import { gsap } from 'gsap';

const CHAPTERS = {
  groups: {
    number: '01',
    title: 'Социальные группы',
    label: 'SOCIAL GROUPS',
    color: '#38bdf8',
  },
  networks: {
    number: '02',
    title: 'Социальные сети',
    label: 'SOCIAL NETWORKS',
    color: '#a78bfa',
  },
  organizations: {
    number: '03',
    title: 'Формальные организации',
    label: 'FORMAL ORGANIZATIONS',
    color: '#2dd4bf',
  },
  research: {
    number: '04',
    title: 'Исследование общества',
    label: 'RESEARCH LABORATORY',
    color: '#fbbf24',
  },
} as const;

export type ChapterKey = keyof typeof CHAPTERS;

export function resolveChapter(slide: HTMLElement) {
  const key = slide.dataset.module ?? 'groups';

  return Object.prototype.hasOwnProperty.call(CHAPTERS, key)
    ? CHAPTERS[key as ChapterKey]
    : CHAPTERS.groups;
}

export class CinematicDirector {
  private overlay: HTMLDivElement | null = null;
  private timeline: gsap.core.Timeline | null = null;
  private previousModule = '';

  private readonly motionQuery = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );

  initialize(): void {
    this.destroy();

    const overlay = document.createElement('div');

    overlay.className = 'cinematic-chapter-overlay';
    overlay.setAttribute('aria-hidden', 'true');

    overlay.innerHTML = `
      <div class="cinematic-chapter-line"></div>
      <div class="cinematic-chapter-copy">
        <span class="cinematic-chapter-number"></span>
        <strong class="cinematic-chapter-title"></strong>
        <span class="cinematic-chapter-label"></span>
      </div>
    `;

    document.body.appendChild(overlay);
    this.overlay = overlay;

    const slides = document.querySelectorAll<HTMLElement>(
      '.reveal .slides > section',
    );

    slides.forEach((slide, index) => {
      slide.classList.toggle(
        'cinematic-genesis',
        index === 0,
      );

      slide.classList.toggle(
        'cinematic-convergence',
        index === slides.length - 1,
      );
    });
  }

  activate(slide: HTMLElement, announce = true): void {
    this.stop();

    const module = slide.dataset.module ?? 'groups';
    const chapter = resolveChapter(slide);

    const changed =
      this.previousModule !== '' &&
      this.previousModule !== module;

    this.previousModule = module;

    document.body.dataset.activeChapter = module;

    document.body.style.setProperty(
      '--cinematic-accent',
      chapter.color,
    );

    if (
      !changed ||
      !announce ||
      this.motionQuery.matches ||
      !this.overlay
    ) return;

    const overlay = this.overlay;

    const number = overlay.querySelector(
      '.cinematic-chapter-number',
    );

    const title = overlay.querySelector(
      '.cinematic-chapter-title',
    );

    const label = overlay.querySelector(
      '.cinematic-chapter-label',
    );

    const line = overlay.querySelector(
      '.cinematic-chapter-line',
    );

    const copy = overlay.querySelector(
      '.cinematic-chapter-copy',
    );

    if (!number || !title || !label || !line || !copy) {
      return;
    }

    number.textContent = `CHAPTER / ${chapter.number}`;
    title.textContent = chapter.title;
    label.textContent = chapter.label;

    overlay.style.setProperty(
      '--chapter-color',
      chapter.color,
    );

    const timeline = gsap.timeline();

    this.timeline = timeline;

    timeline
      .set(overlay, { autoAlpha: 1 })
      .fromTo(
        line,
        { scaleY: 0 },
        {
          scaleY: 1,
          duration: 0.35,
          ease: 'power3.out',
        },
        0,
      )
      .fromTo(
        copy,
        { opacity: 0, x: -18 },
        {
          opacity: 1,
          x: 0,
          duration: 0.45,
          ease: 'power3.out',
        },
        0.08,
      )
      .to(
        overlay,
        {
          autoAlpha: 0,
          y: -8,
          duration: 0.35,
          ease: 'power2.in',
        },
        1.55,
      );
  }

  stop(): void {
    this.timeline?.kill();
    this.timeline = null;

    if (this.overlay) {
      gsap.set(this.overlay, {
        autoAlpha: 0,
        y: 0,
      });
    }
  }

  destroy(): void {
    this.stop();

    this.overlay?.remove();
    this.overlay = null;

    this.previousModule = '';

    delete document.body.dataset.activeChapter;

    document.body.style.removeProperty(
      '--cinematic-accent',
    );
  }
}
