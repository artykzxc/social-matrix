
// ============================================================================
// SOCIAL MATRIX — INPUT MANAGER
// ============================================================================

export interface InputActions {
  next: () => void;
  previous: () => void;
  first: () => void;
  last: () => void;
  overview: () => void;
  toggleHUD: () => void;
}

export class InputManager {
  private controller: AbortController | null = null;

  constructor(
    private readonly actions: InputActions,
  ) {}

  initialize(): void {
    this.destroy();

    this.controller = new AbortController();

    document.addEventListener(
      'keydown',
      this.handleKeydown,
      {
        signal: this.controller.signal,
      },
    );
  }

  private handleKeydown = (
    event: KeyboardEvent,
  ): void => {
    if (
      event.defaultPrevented ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.repeat
    ) {
      return;
    }

    const target = event.target;

    if (
      target instanceof HTMLElement &&
      (
        target.isContentEditable ||
        target.closest(
          'input, textarea, select, button, [role="dialog"]',
        )
      )
    ) {
      return;
    }

    switch (event.key.toLowerCase()) {
      case 'f':
        event.preventDefault();
        void this.toggleFullscreen();
        break;

      case 'h':
        event.preventDefault();
        this.actions.toggleHUD();
        break;

      case 'o':
        event.preventDefault();
        this.actions.overview();
        break;

      case 'home':
        event.preventDefault();
        this.actions.first();
        break;

      case 'end':
        event.preventDefault();
        this.actions.last();
        break;
    }
  };

  async toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (
        document.documentElement.requestFullscreen
      ) {
        await document.documentElement.requestFullscreen();
      }
    } catch (error) {
      console.warn(
        '[InputManager] Fullscreen unavailable:',
        error,
      );
    }
  }

  destroy(): void {
    this.controller?.abort();
    this.controller = null;
  }
}
