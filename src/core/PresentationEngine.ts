
import Reveal from 'reveal.js';

import { GSAPEngine } from '../animations/GSAPEngine';
import { SceneManager } from './SceneManager';
import { PerformanceManager } from './PerformanceManager';
import { InputManager } from './InputManager';
import { TransitionManager } from '../transitions/TransitionManager';
import { AmbientEngine } from '../graphics/ambient/AmbientEngine';

import { CinematicDirector }
  from '../animations/cinematic/CinematicDirector';

import { PresentationHUD }
  from '../components/PresentationHUD';

// SOCIAL MATRIX
// PRESENTATION ENGINE X — CINEMATIC EDITION

export class PresentationEngine {
  private deck = new Reveal({
    width: 1280,
    height: 720,
    margin: 0.06,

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

      if (target instanceof HTMLElement) {
        if (
          target.isContentEditable ||
          target.closest(
            'input, select, textarea, button',
          )
        ) {
          return false;
        }
      }

      return ![
        'f',
        'h',
        'o',
        'home',
        'end',
      ].includes(event.key.toLowerCase());
    },
  });

  private performance = new PerformanceManager();
  private animations = new GSAPEngine();
  private transitions = new TransitionManager();
  private ambient = new AmbientEngine();
  private cinematic = new CinematicDirector();

  private scenes = new SceneManager(
    this.performance,
  );

  private previousIndex = 0;

  private hud = new PresentationHUD({
    next: () => this.deck.next(),
    previous: () => this.deck.prev(),
    goTo: index => this.deck.slide(index),
    overview: () => this.deck.toggleOverview(),
  });

  private input = new InputManager({
    next: () => this.deck.next(),
    previous: () => this.deck.prev(),
    first: () => this.deck.slide(0),

    last: () => {
      this.deck.slide(
        this.deck.getTotalSlides() - 1,
      );
    },

    overview: () => this.deck.toggleOverview(),

    toggleHUD: () => {
      document.body.classList.toggle(
        'hud-hidden',
      );
    },
  });

  async initialize(): Promise<void> {
    await this.deck.initialize();

    this.transitions.initialize();
    this.ambient.initialize();
    this.cinematic.initialize();
    this.hud.initialize();

    this.previousIndex = this.deck.getIndices().h;

    this.animations.setProfile('cinematic');
    this.transitions.setProfile('cinematic');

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

    this.activateCurrentSlide(false);

    if (!document.hidden && !this.deck.isOverview()) {
      this.ambient.resume();
    } else {
      this.pause();
    }

    console.info(
      '[SOCIAL MATRIX] Cinematic Edition Online',
    );
  }

  private handleSlideChanged = (): void => {
    const currentIndex = this.deck.getIndices().h;

    const direction =
      currentIndex >= this.previousIndex ? 1 : -1;

    const active =
      !this.deck.isOverview() && !document.hidden;

    if (active) {
      this.transitions.play(direction);
    }

    this.previousIndex = currentIndex;

    this.activateCurrentSlide(active);

    if (!active) {
      this.pause();
    }
  };

  private handleOverviewShown = (): void => {
    this.pause();
  };

  private handleOverviewHidden = (): void => {
    if (!document.hidden) {
      this.resume();
    }
  };

  private activateCurrentSlide(
    announce = true,
  ): void {
    const slide = this.deck.getCurrentSlide();

    if (!slide) return;

    this.ambient.setSlide(slide);
    this.cinematic.activate(slide, announce);
    this.animations.play(slide);

    void this.scenes.activate(slide);

    this.hud.update(
      slide,
      this.deck.getIndices().h,
    );

    this.updateStatus();
  }

  private updateStatus(): void {
    const index = this.deck.getIndices().h + 1;
    const total = this.deck.getTotalSlides();

    const counter = document.getElementById(
      'slide-counter',
    );

    const status = document.getElementById(
      'engine-status',
    );

    if (counter) {
      counter.textContent =
        `${String(index).padStart(2, '0')} / ` +
        `${String(total).padStart(2, '0')}`;
    }

    if (status) {
      status.textContent =
        'ENGINE ONLINE / CINEMATIC';
    }
  }

  private pause(): void {
    this.scenes.pause();
    this.animations.pause();
    this.ambient.pause();
    this.transitions.stop();
    this.cinematic.stop();
  }

  private resume(): void {
    this.scenes.resume();
    this.animations.resume();
    this.ambient.resume();
  }

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.pause();
    } else if (!this.deck.isOverview()) {
      this.resume();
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
    this.cinematic.destroy();
    this.animations.destroy();
    this.transitions.destroy();
    this.ambient.destroy();
    this.scenes.destroy();
    this.deck.destroy();

    document.body.classList.remove('hud-hidden');
  }
}
