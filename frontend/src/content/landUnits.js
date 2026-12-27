export const SQM_PER_SQFT = 0.09290304;

const unit = (key, label, labelNe, sqft) => ({ key, label, labelNe, sqft, sqm: sqft * SQM_PER_SQFT });

export const HILL_UNITS = [
  unit("ropani", "Ropani", "रोपनी", 5476),
  unit("aana", "Aana", "आना", 342.25),
  unit("paisa", "Paisa", "पैसा", 85.5625),
  unit("daam", "Daam", "दाम", 21.390625),
];

export const TERAI_UNITS = [
  unit("bigha", "Bigha", "बिघा", 72900),
  unit("kattha", "Kattha", "कठ्ठा", 3645),
  unit("dhur", "Dhur", "धुर", 182.25),
];
