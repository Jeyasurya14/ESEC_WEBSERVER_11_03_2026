import { licenseCall, type DetailReport } from '../detail/detail-request';
import { validPeriod } from '../../shared/report-helpers';
import { validDetailParameters } from '../detail/detail-request';

export const qosReport: DetailReport = {
  title: 'QOS',
  chart: true,
  workingDays: true,
  hours: true,
  times: true,
  validate: 'report',
  query({ identity, dates, options, scope, extra }) {
    const { reduction, businessHours, workingDays, category, startTime, endTime } = options;
    if (
      scope !== 'organization' ||
      !validPeriod(...dates) ||
      !Number.isSafeInteger(reduction) ||
      reduction < 1
    )
      return null;
    const filters = [businessHours ? '' : '24', workingDays ? '' : 'Y', reduction, ...dates];
    if (extra) return licenseCall('organization_qos_1', [...identity, ...filters]);
    if (businessHours && !validDetailParameters(options)) return null;
    return licenseCall('organization_qos', [
      ...identity,
      category === 'date' ? 'date' : '',
      ...filters,
      businessHours ? startTime : '00:00',
      businessHours ? endTime : '24:00',
    ]);
  },
};
