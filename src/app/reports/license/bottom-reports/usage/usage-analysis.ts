import type { LicenseRecord } from '../../shared/report-helpers';
import { toNumber } from '../../../../shared/grid/columns';

export const USAGE_MATRIX_HOURS_PREFIX = 'hours: ';

export function groupUsage(rows: readonly LicenseRecord[], field: string): LicenseRecord[] {
  const groups = new Map<string, { row: LicenseRecord; users: Set<string> }>();
  for (const usageRow of rows) {
    const label = String(usageRow[field] ?? '') || 'Not Available';
    // Department/group identities include their parent scope; identical names must not merge.
    const parent =
      field === 'dept'
        ? String(usageRow['divn'] ?? '')
        : field === 'g_name'
          ? String(usageRow['g_type'] ?? '')
          : '';
    const groupKey = JSON.stringify([parent, label]);
    let group = groups.get(groupKey);
    if (!group) {
      group = {
        row: {
          [field]: label,
          ...(field === 'dept' ? { divn: parent } : field === 'g_name' ? { g_type: parent } : {}),
        },
        users: new Set(),
      };
      groups.set(groupKey, group);
    }
    if (usageRow['user_id']) group.users.add(String(usageRow['user_id']));
    for (const metric of ['du', 'dw', 'du_q', 'dw_q', 'session'])
      group.row[metric] = Number(group.row[metric] ?? 0) + (toNumber(usageRow[metric]) ?? 0);
    group.row['users'] = group.users.size;
  }
  return [...groups.values()].map((group) => group.row);
}

export function usageMatrix(rows: readonly LicenseRecord[], field: string): LicenseRecord[] {
  const groups = new Map<string, LicenseRecord>();
  for (const usageRow of rows) {
    const identity = String(usageRow['user_id'] ?? usageRow['wksn'] ?? 'Unknown');
    const category = String(usageRow[field] ?? '') || 'Not Available';
    let row = groups.get(identity);
    if (!row) {
      row = { user_id: identity, user_name: usageRow['user_name'] ?? '', total_hours: 0 };
      groups.set(identity, row);
    }
    const hours = toNumber(usageRow['du_q'] ?? usageRow['du']) ?? 0;
    // Prefix backend labels so a group named user_id cannot overwrite the identity columns.
    const column = USAGE_MATRIX_HOURS_PREFIX + category;
    row[column] = Number(row[column] ?? 0) + hours;
    row['total_hours'] = Number(row['total_hours']) + hours;
  }
  return [...groups.values()];
}
