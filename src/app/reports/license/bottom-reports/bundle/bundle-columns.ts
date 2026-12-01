import {
  columnGroup,
  numberColumn,
  textColumn,
  type Column,
} from '../../../../shared/grid/columns';
import type { LicenseRecord } from '../../shared/report-helpers';

export function bundleMatrixColumns(
  bundles: string[],
  issued: boolean,
  peak: boolean,
): Column<LicenseRecord>[] {
  const metrics = (prefix: string) => [
    numberColumn<LicenseRecord>(`${prefix}_issued`, 'I', { hide: !issued, width: 90 }),
    numberColumn<LicenseRecord>(`${prefix}_peak`, 'DP', { hide: !peak, width: 90 }),
  ];
  return [
    textColumn('submodule', 'Bundle - Sub Module', { pinned: 'left', width: 260 }),
    columnGroup('Sum', metrics('sum')),
    ...bundles.map((bundle, index) => columnGroup(bundle, metrics(`b${index}`))),
  ];
}
