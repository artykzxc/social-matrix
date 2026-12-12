
import Reveal from 'reveal.js';

import { GSAPEngine } from '../animations/GSAPEngine';
import { SceneManager } from './SceneManager';
import { PerformanceManager } from './PerformanceManager';

export class PresentationEngine {
  private deck = new Reveal({
    width: 1280,
    height: 720,
    margin: 0.06,

    controls: true,
    controlsTutorial: false,
    progress: true,

    hash: true,
    history: false,
    center: true,
    touch: true,
    keyboard: true,
    overview: true,

    transition: 'fade',
    transitionSpeed: 'fast',
    backgroundTransition: 'fade',
  });

  private performance = new PerformanceManager();
  private animations = new GSAPEngine();
  private scenes = new SceneManager(this.performance);

  async initialize(): Promise<void> {
    await this.deck.initialize();

    this.deck.on('slidechanged', () => {
      this.activateCurrentSlide();
    });

    document.addEventListener(
      'visibilitychange',
      this.handleVisibility,
    );

    this.activateCurrentSlide();

    console.info(
      '[SOCIAL MATRIX] Engine initialized',
      this.performance.getProfile(),
    );
  }

  private activateCurrentSlide(): void {
    const slide = this.deck.getCurrentSlide();

    if (!slide) return;

    this.animations.play(slide);
    void this.scenes.activate(slide);

    const index = this.deck.getIndices().h + 1;
    const total = this.deck.getTotalSlides();

    const counter = document.getElementById('slide-counter');
    const status = document.getElementById('engine-status');

    if (counter) {
      counter.textContent =
        `${String(index).padStart(2, '0')} / ` +
        `${String(total).padStart(2, '0')}`;
    }

    if (status) {
      status.textContent =
        `ENGINE ONLINE / ${this.performance
          .getProfile()
          .toUpperCase()}`;
    }
  }

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.scenes.pause();
    } else {
      this.scenes.resume();
    }
  };

  destroy(): void {
    document.removeEventListener(
      'visibilitychange',
      this.handleVisibility,
    );

    this.animations.destroy();
    this.scenes.destroy();
    this.deck.destroy();
  }
}
