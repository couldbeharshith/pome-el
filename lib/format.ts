export const percent = (fraction: number) => (fraction * 100).toFixed(1) + "%";

export function signedGap(fraction: number) {
  const points = Math.abs(fraction * 100) < 0.05 ? 0 : fraction * 100;
  return (points > 0 ? "+" : "") + points.toFixed(1) + " pp";
}

const dateFormatter = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
export const displayDate = (value: string) => dateFormatter.format(new Date(value));
