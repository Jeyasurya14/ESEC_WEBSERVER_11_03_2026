import { licenseCall, type DetailReport } from '../detail/detail-request';
import { assetInfoColumns } from './asset-info-columns';

export const assetInfoReport: DetailReport = {
  title: 'Asset Info',
  chart: false,
  workingDays: true,
  hours: true,
  columns: ({ settings }) => assetInfoColumns(settings),
  query({ row, dates, options, holiday }) {
    return licenseCall('organization_utilization_asset_info', [
      row.server,
      ...dates,
      options.businessHours ? 'W' : '',
      holiday,
    ]);
  },
};
