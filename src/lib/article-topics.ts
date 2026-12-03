/**
 * The ten topics of the car guides. Lives apart from src/content.config.ts because that file imports the
 * content loader (Node-only code) and must never be bundled into the Worker; pages import it from here.
 */
export const ARTICLE_TOPICS = {
  brakes: { name: 'Brakes', blurb: 'Pads, discs, fluid and the noises that tell you something is wrong.', art: 'brakes' },
  engine: { name: 'Engine and oil', blurb: 'Engine oil, fluids, belts and keeping the engine healthy.', art: 'engine-oil-fluids' },
  battery: { name: 'Battery and electrical', blurb: 'Batteries, starting, charging, fuses and wiring.', art: 'batteries' },
  cooling: { name: 'Cooling and AC', blurb: 'Coolant, radiators, overheating and air conditioning.', art: 'coolant' },
  suspension: { name: 'Suspension, steering and tyres', blurb: 'Shocks, bushes, alignment, wheels and tyres.', art: 'suspension-steering' },
  lights: { name: 'Lights and visibility', blurb: 'Headlights, bulbs, wipers and seeing clearly at night.', art: 'lighting' },
  filters: { name: 'Filters, fuel and ignition', blurb: 'Air, oil, fuel and cabin filters, spark plugs and fuel systems.', art: 'filters' },
  troubleshooting: { name: 'Troubleshooting', blurb: 'Start from the symptom and find the likely cause.', art: 'more-parts' },
  care: { name: 'Maintenance and care', blurb: 'Service schedules, seasonal care and keeping your car looking good.', art: 'car-care' },
  buying: { name: 'Buying guides', blurb: 'How to choose the right part or accessory for your car.', art: 'car-accessories' },
} as const;
export type ArticleTopic = keyof typeof ARTICLE_TOPICS;
