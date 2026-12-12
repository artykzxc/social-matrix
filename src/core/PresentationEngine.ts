
import Reveal from 'reveal.js';

import { GSAPEngine } from '../animations/GSAPEngine';
import { HUDController } from '../components/HUDController';

import { SceneManager } from './SceneManager';
import { PerformanceManager } from './PerformanceManager';
import { InputManager } from './InputManager';

import type { QualityProfile } from '../types/engine';

import { TransitionManager } from '../transitions/TransitionManager';

export class PresentationEngine {
  private deck = new Reveal({
    width: 1280,
    height: 720,
    margin: 0.09,

    controls: false,
    controlsTutorial: false,
    progress: false,

    hash: true,
    history: false,

    center: true,
    touch: true,
    keyboard: true,
    overview: true,

    transition: 'fade',
    transitionSpeed: 'fast',
    backgroundTransition: 'fade',

    keyboardCondition: (event: KeyboardEvent) => {
      const target = event.target;

      if (!(target instanceof HTMLElement)) {
        return true;
      }

      if (
        target.isContentEditable ||
        target.closest('input, select, textarea, button')
      ) {
        return false;
      }

      return !['f', 'h', 'o', 'home', 'end'].includes(
        event.key.toLowerCase(),
      );
    },
  });

  private performance = new PerformanceManager();
  private animations = new GSAPEngine();
  private transitions = new TransitionManager();
  private previousIndex = 0;
  private scenes = new SceneManager(this.performance);

  private input = new InputManager({
    next: () => this.deck.next(),
    previous: () => this.deck.prev(),
    first: () => this.deck.slide(0),
    last: () => {
      this.deck.slide(this.deck.getTotalSlides() - 1);
    },
    overview: () => this.deck.toggleOverview(),
    toggleHUD: () => this.hud.toggle(),
  });

  private hud = new HUDController({
    next: () => this.deck.next(),
    previous: () => this.deck.prev(),
    overview: () => this.deck.toggleOverview(),
    fullscreen: () => {
      void this.input.toggleFullscreen();
    },
    goTo: (index) => this.deck.slide(index),
    setQuality: (profile) => {
      this.setQuality(profile);
    },
  });

  async initialize(): Promise<void> {
    await this.deck.initialize();
    this.transitions.initialize();

this.previousIndex = this.deck.getIndices().h;

this.animations.setProfile(
  this.performance.getProfile(),
);

this.transitions.setProfile(
  this.performance.getProfile(),
);
    this.hud.initialize();
    this.input.initialize();

    this.deck.on(
      'slidechanged',
      this.handleSlideChanged,
    );

    this.deck.on(
      'overviewshown',
      this.handleOverviewShown,
    );

    this.deck.on(
      'overviewhidden',
      this.handleOverviewHidden,
    );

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

  private handleSlideChanged = (): void => {
  const currentIndex = this.deck.getIndices().h;

  const direction =
    currentIndex >= this.previousIndex ? 1 : -1;

  if (!this.deck.isOverview() && !document.hidden) {
    this.transitions.play(direction);
  }

  this.previousIndex = currentIndex;

  this.activateCurrentSlide();
};

  private handleOverviewShown = (): void => {
    this.scenes.pause();
  };

  private handleOverviewHidden = (): void => {
    if (!document.hidden) {
      this.scenes.resume();
    }
  };

  private activateCurrentSlide(): void {
    const slide = this.deck.getCurrentSlide();

    if (!slide) return;

    this.animations.play(slide);
    void this.scenes.activate(slide);

    this.updateHUD();
  }

  private updateHUD(): void {
    const index = this.deck.getIndices().h;
    const total = this.deck.getTotalSlides();
    const profile = this.performance.getProfile();

    this.hud.update(index, total, profile);

    const counter = document.getElementById(
      'slide-counter',
    );

    const status = document.getElementById(
      'engine-status',
    );

    if (counter) {
      counter.textContent =
        `${String(index + 1).padStart(2, '0')} / ` +
        `${String(total).padStart(2, '0')}`;
    }

    if (status) {
      status.textContent =
        `ENGINE ONLINE / ${profile.toUpperCase()}`;
    }
  }

  private setQuality(profile: QualityProfile): void {
    if (profile === this.performance.getProfile()) {
    this.animations.setProfile(profile);
    this.transitions.setProfile(profile);
      return;
    }

    this.performance.setProfile(profile);

    const slide = this.deck.getCurrentSlide();

    if (slide) {
      void this.scenes.activate(slide);
    }

    this.updateHUD();

    console.info(
      '[SOCIAL MATRIX] Quality profile:',
      profile,
    );
  }

  private handleVisibility = (): void => {
  if (document.hidden) {
    this.scenes.pause();
    this.animations.pause();
    this.transitions.stop();
  } else if (!this.deck.isOverview()) {
    this.scenes.resume();
    this.animations.resume();
  }
};

  destroy(): void {
    document.removeEventListener(
      'visibilitychange',
      this.handleVisibility,
    );

    this.deck.off(
      'slidechanged',
      this.handleSlideChanged,
    );

    this.deck.off(
      'overviewshown',
      this.handleOverviewShown,
    );

    this.deck.off(
      'overviewhidden',
      this.handleOverviewHidden,
    );

    this.input.destroy();
    this.hud.destroy();

    this.animations.destroy();
    this.scenes.destroy();

    this.transitions.destroy();
    this.deck.destroy();
  }
}
