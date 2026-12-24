// Everyone on the bench.
export const CAST = {
  gentleman: { name: 'Gentleman', load: () => import('./gentleman.js') },
  silkworm: { name: 'Silkworm', load: () => import('./silkworm.js') },
  sibling: { name: 'Sibling', load: () => import('./sibling.js') },
  staff: { name: 'House staff', load: () => import('./staff.js') },
  spiderling: { name: 'Spiderling', load: () => import('./spiderling.js') },
  grub: { name: 'Lantern grub', load: () => import('./grub.js') },
};
