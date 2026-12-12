
export class OrientationController {
  private root: HTMLElement | null = null;

  private controller: AbortController | null = null;

  initialize(): void {
    this.destroy();

    this.controller = new AbortController();

    const root = document.createElement('aside');

    root.className = 'orientation-hint';

    root.innerHTML = `
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        aria-hidden="true"
      >
        <rect
          x="8"
          y="3"
          width="9"
          height="16"
          rx="2"
        />

        <path d="M3 9a9 9 0 0 1 5-6"/>
        <path d="M3 5v4h4"/>
        <path d="M21 15a9 9 0 0 1-5 6"/>
        <path d="M21 19v-4h-4"/>
      </svg>

      <span>
        Для удобного просмотра поверните экран
      </span>

      <button
        type="button"
        aria-label="Закрыть подсказку"
      >
        ×
      </button>
    `;

    root.querySelector('button')?.addEventListener(
      'click',
      () => {
        root.hidden = true;
      },
      {
        signal: this.controller.signal,
      },
    );

    document.body.appendChild(root);

    this.root = root;
  }

  destroy(): void {
    this.controller?.abort();
    this.controller = null;

    this.root?.remove();
    this.root = null;
  }
}
