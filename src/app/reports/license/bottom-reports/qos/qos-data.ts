import { toNumber } from '../../../../shared/grid/columns';
import type { LicenseRecord } from '../../shared/report-helpers';

export interface QosPoint {
  quantity: number;
  count: number;
  percentage: number;
}

export interface QosCrossing {
  quantity: number;
  position: number;
  licenses: number;
}

const MAX_LINEAR_POINTS = 5000;

/** A descending usage count per level. Zero-usage observations still contribute to the denominator. */
export function qosDistribution(rows: readonly LicenseRecord[], linear: boolean, hours?: number) {
  const values = rows.flatMap((row) => {
    const used = toNumber(row['used']);
    return used !== null && used >= 0 ? [hours === undefined ? used : Math.ceil(used / hours)] : [];
  });
  const used = values.filter((value) => value > 0).sort((a, b) => a - b);
  const maximum = Math.floor(used.at(-1) ?? 0);
  const sampleCount = Math.min(maximum, MAX_LINEAR_POINTS);
  const levels = linear
    ? Array.from(
        { length: sampleCount },
        (_, index) => 1 + Math.round((index * (maximum - 1)) / Math.max(1, sampleCount - 1)),
      )
    : [...new Set(used)];

  const pointsAt = (quantities: readonly number[]): QosPoint[] => {
    let firstMatch = 0;
    return quantities.map((quantity) => {
      while (firstMatch < used.length && used[firstMatch] < quantity) firstMatch++;
      const count = used.length - firstMatch;
      return { quantity, count, percentage: Number(((count / values.length) * 100).toFixed(1)) };
    });
  };
  const points = pointsAt(levels);
  // Preserve all percentage transitions for the license calculation even when chart points are sampled.
  const crossings =
    linear && maximum > sampleCount
      ? pointsAt(
          [
            ...new Set([
              1,
              maximum,
              ...used.flatMap((value) => [Math.floor(value), Math.floor(value) + 1]),
            ]),
          ]
            .filter((level) => level >= 1 && level <= maximum)
            .sort((a, b) => a - b),
        )
      : points;
  return { points, crossings, total: values.length, unused: values.length - used.length };
}

/** Use the last descending crossing, with interpolation between adjacent chart levels. */
export function qosCrossing(
  points: readonly QosPoint[],
  target: number,
  reduction: number,
): QosCrossing | null {
  for (let index = points.length - 1; index >= 0; index--) {
    const point = points[index];
    const next = points[index + 1];
    if (point.percentage === target) return at(point.quantity, index, reduction);
    if (next && point.percentage > target && next.percentage < target) {
      const fraction = (point.percentage - target) / (point.percentage - next.percentage);
      return at(
        point.quantity + fraction * (next.quantity - point.quantity),
        index + fraction,
        reduction,
      );
    }
  }
  return null;
}

function at(quantity: number, position: number, reduction: number): QosCrossing {
  return {
    quantity,
    position,
    licenses: Number((Number(quantity.toFixed(1)) * reduction).toFixed(1)),
  };
}
