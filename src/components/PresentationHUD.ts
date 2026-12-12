
import { resolveChapter }
  from '../animations/cinematic/CinematicDirector';

interface HUDNavigation {
  next(): void;
  previous(): void;
  goTo(index: number): void;
  overview(): void;
}

export class PresentationHUD {
  private controller: AbortController | null = null;

  private root: HTMLDivElement | null = null;
  private chapter: HTMLDivElement | null = null;

  private segments: HTMLButtonElement[] = [];

  constructor(
    private readonly navigation: HUDNavigation,
  ) {}

  initialize(): void {
    this.destroy();

    this.controller = new AbortController();

    const signal = this.controller.signal;

    const header = document.querySelector(
      '.engine-header',
    );

    const footer = document.querySelector(
      '.engine-footer',
    );

    if (!header || !footer) return;

    const chapter = document.createElement('div');

    chapter.className = 'hud-chapter';

    header.appendChild(chapter);

    this.chapter = chapter;

    const root = document.createElement('div');

    root.className = 'presentation-hud';

    root.innerHTML = `
      <nav class="hud-progress"
           aria-label="Навигация по слайдам"></nav>

      <div class="hud-navigation">
        <button type="button"
                data-hud-action="previous"
                title="Предыдущий слайд"
                aria-label="Предыдущий слайд">‹</button>

        <button type="button"
                data-hud-action="overview"
                title="Обзор презентации"
                aria-label="Обзор презентации">▦</button>

        <button type="button"
                data-hud-action="fullscreen"
                title="Полноэкранный режим"
                aria-label="Полноэкранный режим">⛶</button>

        <button type="button"
                data-hud-action="next"
                title="Следующий слайд"
                aria-label="Следующий слайд">›</button>
      </div>
    `;

    footer.appendChild(root);

    this.root = root;

    const progress = root.querySelector(
      '.hud-progress',
    );

    const slides = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.reveal .slides > section',
      ),
    );

    this.segments = slides.map((slide, index) => {
      const button = document.createElement('button');

      const chapter = resolveChapter(slide);

      const title =
        slide.dataset.title ?? `Слайд ${index + 1}`;

      button.type = 'button';
      button.className = 'hud-segment';

      button.title = `${index + 1}. ${title}`;

      button.setAttribute(
        'aria-label',
        `Перейти к слайду ${index + 1}: ${title}`,
      );

      button.style.setProperty(
        '--segment-color',
        chapter.color,
      );

      button.addEventListener(
        'click',
        () => this.navigation.goTo(index),
        { signal },
      );

      progress?.appendChild(button);

      return button;
    });

    root.querySelectorAll<HTMLButtonElement>(
      '[data-hud-action]',
    ).forEach(button => {
      button.addEventListener(
        'click',
        () => {
          switch (button.dataset.hudAction) {
            case 'previous':
              this.navigation.previous();
              break;

            case 'next':
              this.navigation.next();
              break;

            case 'overview':
              this.navigation.overview();
              break;

            case 'fullscreen':
              void this.toggleFullscreen();
              break;
          }
        },
        { signal },
      );
    });
  }

  update(slide: HTMLElement, index: number): void {
    const chapter = resolveChapter(slide);

    if (this.chapter) {
      this.chapter.textContent =
        `${chapter.number} / ${chapter.label}`;
    }

    this.segments.forEach((segment, position) => {
      segment.classList.toggle(
        'is-completed',
        position < index,
      );

      segment.classList.toggle(
        'is-current',
        position === index,
      );

      if (position === index) {
        segment.setAttribute('aria-current', 'step');
      } else {
        segment.removeAttribute('aria-current');
      }
    });

    const previous =
      this.root?.querySelector<HTMLButtonElement>(
        '[data-hud-action="previous"]',
      );

    const next =
      this.root?.querySelector<HTMLButtonElement>(
        '[data-hud-action="next"]',
      );

    if (previous) previous.disabled = index === 0;

    if (next) {
      next.disabled = index >= this.segments.length - 1;
    }

    const version = document.querySelector(
      '.engine-version',
    );

    if (version) {
      version.textContent = 'CINEMATIC EDITION / V1.0';
    }
  }

  private async toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch (error) {
      console.warn(
        '[SOCIAL MATRIX] Fullscreen unavailable',
        error,
      );
    }
  }

  destroy(): void {
    this.controller?.abort();
    this.controller = null;

    this.root?.remove();
    this.chapter?.remove();

    this.root = null;
    this.chapter = null;

    this.segments = [];
  }
}
