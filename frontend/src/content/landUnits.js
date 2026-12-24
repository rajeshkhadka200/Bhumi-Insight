// Traditional Nepali land measurement units, in square metres.
// Hill system (used in Kathmandu Valley): Ropani – Aana – Paisa – Daam
// Terai system: Bigha – Kattha – Dhur

export const SQM_PER_SQFT = 0.09290304;

export const HILL_UNITS = [
  { key: "ropani", label: "Ropani", sqm: 508.737 },
  { key: "aana", label: "Aana", sqm: 31.796 },
  { key: "paisa", label: "Paisa", sqm: 7.949 },
  { key: "daam", label: "Daam", sqm: 1.987 },
];

export const TERAI_UNITS = [
  { key: "bigha", label: "Bigha", sqm: 6772.632 },
  { key: "kattha", label: "Kattha", sqm: 338.632 },
  { key: "dhur", label: "Dhur", sqm: 16.932 },
];
