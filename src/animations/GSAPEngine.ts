
import { gsap } from 'gsap';

export class GSAPEngine {
  private context: ReturnType<typeof gsap.context> | null = null;

  play(slide: HTMLElement): void {
    this.stop();

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    const elements = slide.querySelectorAll('[data-animate]');

    if (!elements.length || reducedMotion) return;

    this.context = gsap.context(() => {
      const timeline = gsap.timeline({
        defaults: {
          ease: 'power3.out',
          duration: 0.85,
        },
      });

      timeline.fromTo(
        elements,
        {
          opacity: 0,
          y: 36,
          scale: 0.98,
        },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          stagger: 0.14,
          clearProps: 'transform,opacity',
        },
      );
    }, slide);
  }

  stop(): void {
    this.context?.revert();
    this.context = null;
  }

  destroy(): void {
    this.stop();
  }
}
