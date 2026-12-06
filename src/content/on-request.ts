/**
 * Part families the shop helps with that have no listed products yet (garv, 6 Dec 2026: "add the
 * same categories" as other Indian car-parts shops). /categories shows any of these that the live
 * catalogue does not list as an "On order" row; each tile opens the personalised order service with
 * the family typed in. Once the catalogue lists a family (same slug), its tile leaves this row by itself.
 * Names and slugs match catalogue/harness/dict/taxonomy.yaml; drawings are public/cat-art/<slug>.svg.
 */
export interface OnRequest { name: string; slug: string; types: string[] }

export const ON_REQUEST: OnRequest[] = [
  { name: 'Engine Parts', slug: 'engine-parts', types: ['Gaskets & Seals', 'Pistons & Rings', 'Valves & Camshafts', 'Fuel Injectors', 'Turbochargers', 'Engine Bearings'] },
  { name: 'Cooling & AC', slug: 'cooling-ac', types: ['Radiators', 'Water Pumps', 'Thermostats', 'Cooling Fans', 'AC Parts', 'Cooling Hoses'] },
  { name: 'Clutch', slug: 'clutch', types: ['Clutch Plates', 'Clutch Covers', 'Clutch Kits', 'Clutch Bearings'] },
  { name: 'Cables', slug: 'cables', types: ['Accelerator', 'Bonnet & Boot', 'Fuel Lid', 'Gear Shift', 'Speedometer'] },
  { name: 'Body Parts', slug: 'body-parts', types: ['Bumpers & Grilles', 'Body Panels', 'Windshields & Glass', 'Power Window Machines & Motors', 'Door Locks & Handles'] },
];
