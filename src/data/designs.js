// Graphic design gallery. Intrinsic dimensions prevent masonry reflow while images load.
// name -> /Design/<name>.webp (preferred) and /Design/<name>.jpg (fallback).
// `alt` is optional; without it the gallery falls back to DESIGNS_ALT plus the position.

export const DESIGNS = [
  { name: "930 turbo (No border) - FusionFrame", alt: "930 turbo, FusionFrame series", width: 1333, height: 2000 },
  { name: "Apollo 11 - FusionFrame", alt: "Apollo 11, FusionFrame series", width: 1333, height: 2000 },
  { name: "Artemis-1 - FusionFrame", alt: "Artemis-1, FusionFrame series", width: 1333, height: 2000 },
  { name: "Ayrton Senna - FusionFrame", alt: "Ayrton Senna, FusionFrame series", width: 1333, height: 2000 },
  { name: "CTRL - X - VOL 03 00", width: 1545, height: 2000 },
  { name: "CTRL X - VOL 01 00", width: 1545, height: 2000 },
  { name: "CTRLX_VOL02_Poster2", width: 1333, height: 2000 },
  { name: "CTRLX_VOL02_Poster4", width: 1333, height: 2000 },
  { name: "CTRLX_VOL02_poster5", width: 1333, height: 2000 },
  { name: "Euphoria - FusionFrame", alt: "Euphoria, FusionFrame series", width: 1333, height: 2000 },
  { name: "F40 - FusionFrame", alt: "F40, FusionFrame series", width: 1333, height: 2000 },
  { name: "M3 Comp - FusionFrame", alt: "M3 Comp, FusionFrame series", width: 1333, height: 2000 },
  { name: "Metro Boomin - FusionFrame", alt: "Metro Boomin, FusionFrame series", width: 1333, height: 2000 },
  { name: "ONE BOT", width: 1545, height: 2000 },
  { name: "Oppenheimer - FusionFrame", alt: "Oppenheimer, FusionFrame series", width: 1333, height: 2000 },
  { name: "Speedtail - FusionFrame", alt: "Speedtail, FusionFrame series", width: 1333, height: 2000 },
];

// Architecture concept, shown above the posters.
export const FREE_FLOW = {
  title: "Free Flow Sheridan",
  note: "A bus stop and bike share concept for Sheridan College, modelled in SketchUp and rendered in Twinmotion",
  images: [
    { name: "Free Flow Sheridan - bus", alt: "Free Flow Sheridan: a curved copper roof over bike racks and lockers, with a bus pulling in", width: 1920, height: 1080 },
    { name: "Free Flow Sheridan - roof", alt: "Free Flow Sheridan from above: a green roof with a solar panel at its centre", width: 1920, height: 1080 },
    { name: "Free Flow Sheridan - lamp", alt: "Free Flow Sheridan: a cyclist beside the glowing lamp and its round seat", width: 1920, height: 1080 },
  ],
};

export const DESIGNS_FOLDER = "Design";
export const DESIGNS_ALT = "Design by Gabriel Soler";
