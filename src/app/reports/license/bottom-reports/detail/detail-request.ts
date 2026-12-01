import { sqlString } from '../../../../core/api/api.service';
import type { Column } from '../../../../shared/grid/columns';
import type { ReportSettings } from '../../../../shared/report-state/report-settings.service';
import type { OrganizationRow } from '../../organization/organization.data';
import type { LicenseScope } from '../../shared/grouped-reports';
import { validPeriod, type LicenseRecord } from '../../shared/report-helpers';

export interface DetailParameters {
  start: string;
  end: string;
  startTime: string;
  endTime: string;
  workingDays: boolean;
  workingHours: number;
  businessHours: boolean;
  granularity: 'date' | 'week' | 'month' | 'qtr' | 'year' | 'scatter';
  usageView: 'summary' | 'daywise' | 'session' | 'matrix';
  checkoutView: 'date' | 'time';
  category: 'date' | 'points';
  reduction: number;
  newCalculation: boolean;
}

export interface DetailRequest {
  row: OrganizationRow;
  scope: LicenseScope;
  options: DetailParameters;
  identity: string[];
  dates: [start: string, end: string];
  selection: string[];
  holiday: 'N' | 'Y';
  extra: boolean;
}

export interface DetailReport {
  title: string;
  chart: boolean;
  layout?: 'split' | 'chart' | 'grid';
  times?: boolean;
  workingDays?: boolean;
  hours?: boolean;
  granularities?: readonly DetailParameters['granularity'][];
  validate?: 'report';
  extraQuery?: boolean;
  columns?: (grid: DetailGrid) => Column<LicenseRecord>[];
  query: (request: DetailRequest) => string | null;
}

export interface DetailGrid {
  settings: ReportSettings;
  granularity: DetailParameters['granularity'];
  usageView: DetailParameters['usageView'];
  scope: LicenseScope;
  configuration?: boolean;
  rows: readonly LicenseRecord[];
  groupField?: string;
  selectRow?: (row: LicenseRecord) => void;
}

export function licenseCall(procedure: string, queryArgs: (string | number)[]): string {
  return `call esms_m.r_${procedure}(${queryArgs.map((value) => sqlString(String(value))).join(',')});`;
}

export function validDetailParameters(reportOptions: DetailParameters): boolean {
  const clock = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
  return (
    validPeriod(reportOptions.start, reportOptions.end) &&
    clock.test(reportOptions.startTime) &&
    clock.test(reportOptions.endTime) &&
    reportOptions.startTime < reportOptions.endTime &&
    Number.isFinite(reportOptions.workingHours) &&
    reportOptions.workingHours > 0 &&
    Number.isFinite(reportOptions.reduction) &&
    reportOptions.reduction >= 1
  );
}
