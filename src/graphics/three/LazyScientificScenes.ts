// Load standalone scientific scenes only while their slide is active.
type Mount = () => () => void;
const scenes: { selector: string; load: () => Promise<Mount> }[] = [
  { selector: 'section[data-title="Человек внутри общества"]', load: () => import('./SocialOrbit3D').then(m => m.mountSocialOrbit3D) },
  { selector: '#university-network', load: () => import('./UniversityEcosystem3D').then(m => m.mountUniversityEcosystem3D) },
  { selector: '#organization-hierarchy', load: () => import('./OrganizationHierarchy3D').then(m => m.mountOrganizationHierarchy3D) },
  { selector: 'section[data-title="Референтные группы"]', load: () => import('./ReferenceGroups3D').then(m => m.mountReferenceGroups3D) },
  { selector: 'section[data-title="Формальные и неформальные группы"]', load: () => import('./DualStructure3D').then(m => m.mountDualStructure3D) },
  { selector: '#weak-ties-graph', load: () => import('./WeakTies3D').then(m => m.mountWeakTies3D) }
];
export function mountLazyScientificScenes(): () => void {
  const deck = document.querySelector('.reveal');
  const cleanups: (() => void)[] = [];
  for (const { selector, load } of scenes) {
    const slide = document.querySelector(selector)?.closest('section');
    if (!slide) continue;
    let mounted: (() => void) | undefined;
    let pending = false, disposed = false, failed = false;
    const active = () => !disposed && !document.hidden &&
      slide.classList.contains('present') && !deck?.classList.contains('overview');
    const release = () => { const fn = mounted; mounted = undefined; fn?.(); };
    const sync = () => {
      if (!active()) { release(); return; }
      if (mounted || pending || failed) return;
      pending = true;
      void load().then(mount => {
        if (active()) mounted = mount();
      }).catch(error => {
        failed = true;
        console.warn('[LazyScientificScenes] SVG fallback', selector, error);
      }).finally(() => { pending = false; });
    };
    const observer = new MutationObserver(sync);
    observer.observe(slide, { attributes: true, attributeFilter: ['class'] });
    if (deck) observer.observe(deck, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', sync);
    cleanups.push(() => {
      disposed = true;
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      release();
    });
    sync();
  }
  return () => cleanups.forEach(fn => fn());
}
