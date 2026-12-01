import type { DetailGrid } from './detail-request';
import { DETAIL_REPORTS, type DetailView } from './detail-reports';

export function detailColumns(view: DetailView, grid: DetailGrid) {
  return DETAIL_REPORTS[view].columns?.(grid) ?? [];
}
