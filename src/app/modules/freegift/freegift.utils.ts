import { POINTS_PER_DOLLAR } from './freegift.interface';

export const pointsToDollars = (points: number): number =>
  Math.round(((Number(points) || 0) / POINTS_PER_DOLLAR) * 100) / 100;

export const dollarLabel = (points: number): string =>
  `$${pointsToDollars(points).toFixed(2)}`;

// Decorate any item that has a pointsCost/pointsSpent with dollar equivalence,
// so the UI never computes money itself. 1 pt = $0.01 everywhere.
export const withDollars = <T extends Record<string, any>>(o: T) => {
  const pts = (o.pointsCost ?? o.pointsSpent ?? 0) as number;
  return { ...o, dollarValue: pointsToDollars(pts), dollarLabel: dollarLabel(pts) };
};
