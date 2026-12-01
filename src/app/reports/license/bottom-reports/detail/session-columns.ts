import { numberColumn } from '../../../../shared/grid/columns';
import type { LicenseRecord } from '../../shared/report-helpers';

export function licenseHoursColumn(label: string) {
  return numberColumn<LicenseRecord>(undefined, label, {
    colId: 'lic_hrs',
    valueGetter: ({ data }) => (data ? Number(data['du']) * Number(data['qty_u']) : null),
  });
}
