// The ONE constant that decides what gets spilled. Every cup, pool, drip and stain reads from here.
// Patrick Jane actually drinks tea: to switch, change the single value on the next line to "#b9822a".
export const C = { coffee: "#7a4a22" };

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => "#" + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");

// shades derived from C.coffee, so changing the one line above recolours everything
export const L = {
  base: C.coffee,
  mid: mix(C.coffee, "#000000", 0.25),
  deep: mix(C.coffee, "#000000", 0.5),
  light: mix(C.coffee, "#ffffff", 0.3),
  glint: mix(C.coffee, "#ffffff", 0.58),
};
