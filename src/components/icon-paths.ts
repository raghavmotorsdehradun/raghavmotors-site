/**
 * Path data of the stroke icon set (24px grid), shared by components/Icon.astro (inline SVG) and
 * components/IconUse.astro (one sprite symbol per icon, for pages that use an icon many times).
 * Add new icons here only.
 */
export type IconName = 'search' | 'menu' | 'close' | 'arrow-right' | 'arrow-left' | 'arrow-down' | 'arrow-up-right' | 'whatsapp' | 'phone' | 'check' | 'clock' | 'filter' | 'chevron-down' | 'chevron-right' | 'pin' | 'share' | 'bolt' | 'locate' | 'copy' | 'car' | 'pump' | 'drop' | 'cylinder' | 'leaf' | 'plug' | 'list' | 'camera';

export const iconPaths: Record<IconName, string> = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  menu: '<path d="M3 8h18M3 16h18"/>',
  close: '<path d="M5 5l14 14M19 5L5 19"/>',
  'arrow-right': '<path d="M4 12h15M13 6l6 6-6 6"/>',
  'arrow-left': '<path d="M20 12H5M11 6l-6 6 6 6"/>',
  'arrow-down': '<path d="M12 4v15M6 13l6 6 6-6"/>',
  'arrow-up-right': '<path d="M7 17L17 7M8 7h9v9"/>',
  whatsapp: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  filter: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  'chevron-down': '<path d="M6 9l6 6 6-6"/>',
  'chevron-right': '<path d="M9 6l6 6-6 6"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  share: '<path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7"/>',
  copy: '<path d="M9 9h11v11H9z"/><path d="M15 5V4H4v11h1"/>',
  bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
  car: '<path d="M4.3 16.5H2.8a.8.8 0 0 1-.8-.8v-2.3c0-.8.5-1.4 1.2-1.6l2.9-.9 2.6-2.5c.5-.5 1.2-.8 1.9-.8h4.1c.8 0 1.5.3 2 .9l2.2 2.4 2.6.6c.9.2 1.5 1 1.5 1.9v2.3a.8.8 0 0 1-.8.8h-1.5M9.2 16.5h5.6"/><path d="M6.1 11.4h13"/><circle cx="6.8" cy="16.5" r="2.3"/><circle cx="17.3" cy="16.5" r="2.3"/>',
  pump: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M2.5 21h13M6.5 7.5h5"/><path d="M14 10h1.5a2 2 0 0 1 2 2v4.5a1.75 1.75 0 0 0 3.5 0V8.5L18 5.5"/>',
  drop: '<path d="M12 3s-6.5 7-6.5 11.5a6.5 6.5 0 0 0 13 0C18.5 10 12 3 12 3z"/><path d="M9 15a3 3 0 0 0 3 3"/>',
  cylinder: '<path d="M7 9.5a5 5 0 0 1 10 0V20a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1z"/><path d="M9.5 2.5h5M12 2.5v2"/><path d="M7 13h10"/>',
  leaf: '<path d="M5 19C5 10 10 4.5 20 4.5 20 14.5 14 20 6 20"/><path d="M4 21l9-9"/>',
  plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.1"/><circle cx="4.5" cy="12" r="1.1"/><circle cx="4.5" cy="18" r="1.1"/>',
  camera: '<path d="M4 8h3.5l1.5-2.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.2"/>',
  locate: '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
};
