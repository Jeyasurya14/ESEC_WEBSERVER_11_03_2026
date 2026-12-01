import type { QosPoint } from './qos-data';

/** Fit a straight line or polynomial in normalized coordinates to keep powers well conditioned. */
export function qosFit(points: readonly QosPoint[], degree: 1 | 2 | 3 | 4): QosPoint[] {
  if (points.length <= degree) return [];
  const scale = Math.max(1, points.at(-1)?.quantity ?? 1);
  const size = degree + 1;
  const matrix = Array.from({ length: size }, (_, rowIndex) =>
    Array.from({ length: size + 1 }, (_, columnIndex) =>
      points.reduce(
        (sum, point) =>
          sum +
          (point.quantity / scale) ** (rowIndex + (columnIndex === size ? 0 : columnIndex)) *
            (columnIndex === size ? point.percentage : 1),
        0,
      ),
    ),
  );
  const coefficients = solveCoefficients(matrix);
  if (!coefficients.length) return [];
  while (coefficients.length > 1 && Math.abs(coefficients.at(-1) ?? 0) < 1e-10) coefficients.pop();

  const quantities = points.map((point) => point.quantity);
  if (degree > 1) {
    const root = positiveRoots(coefficients)[0];
    if (root !== undefined) {
      const intercept = root * scale;
      if (!quantities.includes(intercept)) quantities.push(intercept);
    }
  }
  quantities.sort((first, second) => first - second);
  return quantities.map((quantity) => ({
    quantity,
    count: 0,
    percentage: evaluate(coefficients, quantity / scale),
  }));
}

function solveCoefficients(matrix: number[][]): number[] {
  const size = matrix.length;
  for (let columnIndex = 0; columnIndex < size; columnIndex++) {
    const pivotRow = findPivotRow(matrix, columnIndex);
    [matrix[columnIndex], matrix[pivotRow]] = [matrix[pivotRow], matrix[columnIndex]];
    const normalizedRow = matrix[columnIndex];
    const divisor = normalizedRow[columnIndex];
    if (Math.abs(divisor) < 1e-12) return [];
    for (let cellIndex = columnIndex; cellIndex <= size; cellIndex++) {
      normalizedRow[cellIndex] /= divisor;
    }
    for (const row of matrix) {
      if (row === normalizedRow) continue;
      const factor = row[columnIndex];
      for (let cellIndex = columnIndex; cellIndex <= size; cellIndex++) {
        row[cellIndex] -= factor * normalizedRow[cellIndex];
      }
    }
  }
  return matrix.map((row) => row[size]);
}

function findPivotRow(matrix: number[][], column: number): number {
  let pivot = column;
  for (let row = column + 1; row < matrix.length; row++) {
    if (Math.abs(matrix[row][column]) > Math.abs(matrix[pivot][column])) {
      pivot = row;
    }
  }
  return pivot;
}

function evaluate(coefficients: readonly number[], x: number): number {
  return coefficients.reduceRight((value, coefficient) => value * x + coefficient, 0);
}

function positiveRoots(coefficients: readonly number[]): number[] {
  const leading = coefficients.at(-1);
  if (leading === undefined || coefficients.length < 2) return [];
  if (coefficients.length === 2) {
    const root = -coefficients[0] / leading;
    return root > 0 ? [root] : [];
  }
  const bound =
    1 + Math.max(...coefficients.slice(0, -1).map((value) => Math.abs(value / leading)));
  const derivative = coefficients.slice(1).map((value, index) => value * (index + 1));
  const endpoints = [0, ...positiveRoots(derivative).filter((root) => root < bound), bound];
  const roots: number[] = [];
  for (let index = 1; index < endpoints.length; index++) {
    const left = endpoints[index - 1];
    const right = endpoints[index];
    const leftValue = evaluate(coefficients, left);
    const rightValue = evaluate(coefficients, right);
    if (Math.abs(rightValue) < 1e-9) roots.push(right);
    else if (Math.abs(leftValue) >= 1e-9 && Math.sign(leftValue) !== Math.sign(rightValue)) {
      roots.push(bisectRoot(coefficients, left, right, Math.sign(leftValue)));
    }
  }
  return roots;
}

function bisectRoot(
  coefficients: readonly number[],
  left: number,
  right: number,
  leftSign: number,
): number {
  for (let step = 0; step < 80; step++) {
    const middle = (left + right) / 2;
    if (Math.sign(evaluate(coefficients, middle)) === leftSign) left = middle;
    else right = middle;
  }
  return (left + right) / 2;
}
