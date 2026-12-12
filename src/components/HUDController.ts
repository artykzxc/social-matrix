
import type { QualityProfile } from '../types/engine';

export interface HUDActions {
  next: () => void;
  previous: () => void;
  overview: () => void;
  fullscreen: () => void;
  goTo: (index: number) => void;
  setQuality: (profile: QualityProfile) => void;
}

export class HUDController {
  private controller: AbortController | null = null;

  private root: HTMLElement | null = null;
  private hidden = false;

  constructor(
    private readonly actions: HUDActions,
  ) {}

  initialize(): void {
    this.destroy();

    this.controller = new AbortController();

    const root = document.createElement('nav');

    root.className = 'presentation-hud';
    root.setAttribute(
      'aria-label',
      'Управление презентацией',
    );

    root.innerHTML = `
      <div class="hud-progress">
        <div class="hud-progress__fill"></div>
      </div>

      <div class="hud-toolbar">

        <div class="hud-group">

          <button
            class="hud-button"
            data-action="overview"
            title="Обзор слайдов (O)"
            aria-label="Обзор слайдов"
          >
            <svg viewBox="0 0 24 24">
              <rect x="3" y="3" width="7" height="7" rx="1"/>
              <rect x="14" y="3" width="7" height="7" rx="1"/>
              <rect x="3" y="14" width="7" height="7" rx="1"/>
              <rect x="14" y="14" width="7" height="7" rx="1"/>
            </svg>
          </button>

        </div>

        <div class="hud-group hud-group--center">

          <button
            class="hud-button"
            data-action="previous"
            aria-label="Предыдущий слайд"
            title="Предыдущий слайд"
          >
            <svg viewBox="0 0 24 24">
              <path d="m15 18-6-6 6-6"/>
            </svg>
          </button>

          <select
            class="hud-slide-select"
            aria-label="Выбрать слайд"
          ></select>

          <button
            class="hud-button"
            data-action="next"
            aria-label="Следующий слайд"
            title="Следующий слайд"
          >
            <svg viewBox="0 0 24 24">
              <path d="m9 18 6-6-6-6"/>
            </svg>
          </button>

        </div>

        <div class="hud-group">

          <select
            class="hud-quality-select"
            aria-label="Качество графики"
            title="Качество графики"
          >
            <option value="performance">
              ECO
            </option>

            <option value="balanced">
              BAL
            </option>

            <option value="cinematic">
              MAX
            </option>
          </select>

          <button
            class="hud-button"
            data-action="fullscreen"
            title="Полноэкранный режим (F)"
            aria-label="Полноэкранный режим"
          >
            <svg viewBox="0 0 24 24">
              <path d="
                M8 3H3v5
                M16 3h5v5
                M21 16v5h-5
                M3 16v5h5
              "/>
            </svg>
          </button>

        </div>

      </div>
    `;

    document.body.appendChild(root);

    this.root = root;

    const signal = this.controller.signal;

    root.addEventListener(
      'click',
      this.handleClick,
      { signal },
    );

    root.addEventListener(
      'change',
      this.handleChange,
      { signal },
    );
  }

  private handleClick = (
    event: MouseEvent,
  ): void => {
    const target = event.target;

    if (!(target instanceof Element)) return;

    const button = target.closest<HTMLElement>(
      '[data-action]',
    );

    switch (button?.dataset.action) {
      case 'next':
        this.actions.next();
        break;

      case 'previous':
        this.actions.previous();
        break;

      case 'overview':
        this.actions.overview();
        break;

      case 'fullscreen':
        this.actions.fullscreen();
        break;
    }
  };

  private handleChange = (
    event: Event,
  ): void => {
    const target = event.target;

    if (!(target instanceof HTMLSelectElement)) {
      return;
    }

    if (target.matches('.hud-slide-select')) {
      this.actions.goTo(Number(target.value));
    }

    if (target.matches('.hud-quality-select')) {
      const value = target.value;

      if (
        value === 'performance' ||
        value === 'balanced' ||
        value === 'cinematic'
      ) {
        this.actions.setQuality(value);
      }
    }
  };

  update(
    index: number,
    total: number,
    profile: QualityProfile,
  ): void {
    if (!this.root) return;

    const progress = this.root.querySelector<HTMLElement>(
      '.hud-progress__fill',
    );

    const select = this.root.querySelector<HTMLSelectElement>(
      '.hud-slide-select',
    );

    const quality = this.root.querySelector<HTMLSelectElement>(
      '.hud-quality-select',
    );

    if (progress) {
      const percent = total > 0
        ? ((index + 1) / total) * 100
        : 0;

      progress.style.width = `${percent}%`;
    }

    if (select) {
      if (select.options.length !== total) {
        select.replaceChildren();

        for (let i = 0; i < total; i++) {
          const option = document.createElement('option');

          option.value = String(i);

          option.textContent =
            `${String(i + 1).padStart(2, '0')} / ` +
            `${String(total).padStart(2, '0')}`;

          select.appendChild(option);
        }
      }

      select.value = String(index);
    }

    if (quality) {
      quality.value = profile;
    }

    const previous = this.root.querySelector<HTMLButtonElement>(
      '[data-action="previous"]',
    );

    const next = this.root.querySelector<HTMLButtonElement>(
      '[data-action="next"]',
    );

    if (previous) {
      previous.disabled = index <= 0;
    }

    if (next) {
      next.disabled = index >= total - 1;
    }
  }

  toggle(): void {
    this.hidden = !this.hidden;

    document.body.classList.toggle(
      'hud-hidden',
      this.hidden,
    );

    if (this.root) {
      this.root.inert = this.hidden;
    }
  }

  destroy(): void {
    this.controller?.abort();
    this.controller = null;

    this.root?.remove();
    this.root = null;

    this.hidden = false;
    document.body.classList.remove('hud-hidden');
  }
}
