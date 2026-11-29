const plain = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });
const plusMinus = new Intl.NumberFormat("de-DE", {
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});

export const show = (value: number | null) => (value === null ? "–" : plain.format(value));
export const signed = (value: number | null) => (value === null ? "–" : plusMinus.format(value));

/** CSS-Klasse nach Vorzeichen. */
export const tone = (value: number | null) =>
  value === null || Math.round(value) === 0 ? undefined : value > 0 ? "plus" : "minus";
