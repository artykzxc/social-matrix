// Decorative motion for the five existing scientific diagrams.

export function mountScientificMotion(): void {
  const diagrams = [
    { selector: 'svg[aria-label="Формальная иерархия"]', kind: 'formal' },
    { selector: 'svg[aria-label="Неформальная сеть общения"]', kind: 'informal' },
    { selector: 'svg[aria-label="Модель референтных групп"]', kind: 'reference' },
    { selector: '#weak-ties-graph svg', kind: 'weak' },
    { selector: '#organization-hierarchy svg', kind: 'hierarchy' },
    { selector: '#university-network svg', kind: 'university' },
  ];
  for (const { selector, kind } of diagrams) {
    const svg = document.querySelector<SVGSVGElement>(selector);
    if (!svg || svg.classList.contains('sm-motion')) continue;
    svg.classList.add('sm-motion', `sm-motion--${kind}`);
    const edges = Array.from(svg.querySelectorAll<SVGGeometryElement>('line, path'));
    const nodes = Array.from(svg.querySelectorAll<SVGElement>(
      kind === 'hierarchy' ? '.org-node' : kind === 'university' ? '.university-node' : 'circle, rect',
    ));
    nodes.forEach((node, i) => {
      node.classList.add('sm-motion-node');
      node.style.setProperty('--sm-delay', `${0.15 + i * 0.075}s`);
    });
    edges.forEach((edge, i) => {
      edge.classList.add('sm-motion-edge');
      const bridge = kind === 'weak' && edge.getAttribute('stroke') === '#fbbf24';
      edge.style.setProperty('--sm-delay', `${bridge ? 1.25 : 0.35 + i * 0.045}s`);
      if (kind === 'weak' && !bridge) return;
      // Clone only existing geometry; no new scientific relationships.
      const pulse = edge.cloneNode(false) as SVGGeometryElement;
      pulse.removeAttribute('id');
      pulse.removeAttribute('style');
      pulse.setAttribute('class', 'sm-motion-pulse');
      pulse.setAttribute('aria-hidden', 'true');
      pulse.setAttribute('fill', 'none');
      pulse.setAttribute('stroke', bridge ? '#fbbf24' : kind === 'informal' ? '#a78bfa' : kind === 'formal' || kind === 'reference' ? '#38bdf8' : edge.getAttribute('stroke') || '#2dd4bf');
      pulse.setAttribute('stroke-width', '2.8');
      pulse.setAttribute('pathLength', '100');
      pulse.style.setProperty('--sm-pulse-delay', `${2 + (i % 6) * 0.27}s`);
      if (kind === 'reference') pulse.classList.add('sm-motion-pulse--reverse');
      // Insert behind vertices, in the same coordinate system as the original.
      edge.parentNode?.insertBefore(pulse, edge.nextSibling);
    });
  }
}
