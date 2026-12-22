// Design tokens for the "evidence room" redesign: ink on paper, printed flat. No glow, no gradient borders.
// Colours are sampled from the Mentalist stills in assets/jane/photos so graphics and photos sit together:
//   poster paper #cec0bd, pop-art red #d70101, poster crimson #8d0610 / #6a0208, ink black #010101.
export const W = 860;                        // every full-width asset is 860 wide (GitHub column is about 830)
export const M = 48;                         // page margin inside assets: content runs from x=48 to x=812
export const S = { xs: 8, sm: 16, md: 24, lg: 48 }; // spacing scale

export const INK = {
  black: "#141210",    // warm black ink
  coal: "#1c1916",     // dark board / desk
  coal2: "#2b2622",    // lifted dark panel
  paper: "#e8dfd0",    // aged cream sheet
  paperHi: "#f3ecdf",  // fresh sheet / highlights
  paperLo: "#cdbfa8",  // paper shadow, aged edge
  kraft: "#c8a46a",    // manila folder
  kraftLo: "#a58350",
  red: "#c1121a",      // printed red (marker, stamps, tape)
  redDeep: "#7d0a10",  // dried blood-red: drips, stamp shadow
  blue: "#27499a",     // ballpoint pen, used sparingly for notes
  grey: "#8a8176",
  mute: "#6c645b",
};

// Live text must use web-safe stacks. Display type is outlined (see lib/type.mjs), never live.
export const FONT = {
  serif: "Georgia,'Times New Roman','Noto Serif',serif",
  mono: "'Courier New',Courier,'Liberation Mono','Nimbus Mono PS',monospace",
};

// Smallest sizes (in the 860px design) that stay readable when GitHub scales the image to a ~336px phone column (x0.39).
export const MIN_ESSENTIAL_PX = 24;  // anything the reader must read
export const MIN_DECOR_PX = 9;       // texture-only micro labels
