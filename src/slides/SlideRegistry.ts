
import groups from './modules/01-groups.html?raw';
import networks from './modules/02-networks.html?raw';
import organizations from './modules/03-organizations.html?raw';
import research from './modules/04-research.html?raw';

export class SlideRegistry {
  private readonly modules = [
    {
      id: 'groups',
      content: groups,
    },
    {
      id: 'networks',
      content: networks,
    },
    {
      id: 'organizations',
      content: organizations,
    },
    {
      id: 'research',
      content: research,
    },
  ];

  mount(container: HTMLElement): number {
    const fragment = document.createDocumentFragment();

    for (const module of this.modules) {
      const template = document.createElement('template');

      template.innerHTML = module.content.trim();

      const sections = Array.from(
        template.content.children,
      ).filter(
        (element): element is HTMLElement =>
          element instanceof HTMLElement &&
          element.tagName === 'SECTION',
      );

      for (const section of sections) {
        section.classList.add('scientific-slide');

        section.dataset.module = module.id;

        fragment.appendChild(section);
      }
    }

    const count = fragment.childElementCount;

    if (count === 0) {
      return 0;
    }

    container.replaceChildren(fragment);

    console.info(
      `[SOCIAL MATRIX] Loaded ${count} scientific slides`,
    );

    return count;
  }
}
