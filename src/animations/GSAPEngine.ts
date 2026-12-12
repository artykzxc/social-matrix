
import { gsap } from 'gsap';

export type MotionProfile = 'cinematic';

type AnimationPreset =
  | 'rise'
  | 'left'
  | 'right'
  | 'scale'
  | 'blur'
  | 'fade'
  | 'reveal';

export class GSAPEngine {
  private context: gsap.Context | null = null;

  private timeline: gsap.core.Timeline | null = null;

  private readonly motionQuery = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );

  private readonly presets: Record<
    AnimationPreset,
    gsap.TweenVars
  > = {
    rise: {
      opacity: 0,
      y: 36,
      scale: 0.98,
    },

    left: {
      opacity: 0,
      x: -48,
    },

    right: {
      opacity: 0,
      x: 48,
    },

    scale: {
      opacity: 0,
      scale: 0.88,
    },

    blur: {
      opacity: 0,
      y: 16,
      filter: 'blur(8px)',
    },

    fade: {
      opacity: 0,
    },

    reveal: {
      opacity: 0,
      clipPath: 'inset(0 100% 0 0)',
    },
  };

  setProfile(_profile: MotionProfile): void {
    // Cinematic mode is permanent.
  }

  private getPreset(
    element: HTMLElement,
  ): gsap.TweenVars {
    const name = element.dataset.animate;

    if (
      name &&
      Object.prototype.hasOwnProperty.call(
        this.presets,
        name,
      )
    ) {
      return this.presets[name as AnimationPreset];
    }

    return this.presets.rise;
  }

  private readNumber(
    value: string | undefined,
    fallback: number,
    min: number,
    max: number,
  ): number {
    if (!value?.trim()) return fallback;

    const parsed = Number(value);

    if (!Number.isFinite(parsed)) {
      return fallback;
    }

    return Math.min(
      max,
      Math.max(min, parsed),
    );
  }

  play(slide: HTMLElement): void {
    this.stop();

    if (this.motionQuery.matches) return;

    const elements = Array.from(
      slide.querySelectorAll<HTMLElement>(
        '[data-animate]',
      ),
    );

    const groups = Array.from(
      slide.querySelectorAll<HTMLElement>(
        '[data-stagger]',
      ),
    );

    if (!elements.length && !groups.length) {
      return;
    }

    const duration = 1.1;

    const stagger = 0.16;

    this.context = gsap.context(() => {
      const timeline = gsap.timeline({
        defaults: {
          duration,
          ease: 'power3.out',
        },
      });

      this.timeline = timeline;

      elements.forEach((element, index) => {
        const delay = this.readNumber(
          element.dataset.delay,
          index * stagger,
          0,
          5,
        );

        const customDuration = this.readNumber(
          element.dataset.duration,
          duration,
          0.1,
          3,
        );

        const from = this.getPreset(element);

        const to: gsap.TweenVars = {
          opacity: 1,
          duration: customDuration,
          clearProps: 'transform,opacity,filter,clipPath',
        };

        if ('x' in from) to.x = 0;

        if ('y' in from) to.y = 0;

        if ('scale' in from) to.scale = 1;

        if ('filter' in from) {
          to.filter = 'blur(0px)';
        }

        if ('clipPath' in from) {
          to.clipPath = 'inset(0 0% 0 0)';
        }

        timeline.fromTo(
          element,
          { ...from },
          to,
          delay,
        );
      });

      groups.forEach((group) => {
        const children = Array.from(
          group.children,
        ).filter(
          (child): child is HTMLElement =>
            child instanceof HTMLElement &&
            !child.hasAttribute('data-animate'),
        );

        if (!children.length) return;

        timeline.fromTo(
          children,
          {
            opacity: 0,
            y: 20,
          },
          {
            opacity: 1,
            y: 0,
            duration,
            stagger,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          },
          this.readNumber(
            group.dataset.delay,
            0.2,
            0,
            5,
          ),
        );
      });
    }, slide);
  }

  pause(): void {
    this.timeline?.pause();
  }

  resume(): void {
    this.timeline?.resume();
  }

  stop(): void {
    this.context?.revert();

    this.context = null;

    this.timeline = null;
  }

  destroy(): void {
    this.stop();
  }
}
