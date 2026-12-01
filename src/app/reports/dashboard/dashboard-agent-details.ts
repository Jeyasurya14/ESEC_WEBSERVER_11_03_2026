import { sqlString } from '../../core/api/api.service';
import { literal } from '../../core/utils/data';
import { parseDate } from '../../shared/utils/dates';
import type { LicenseRecord } from '../license/shared/report-helpers';
import type { InventoryTab } from './dashboard-agent-columns';

const computer = literal(['wksn', 'Computer', 150, 'masked']);
const group = literal(['grp', 'Group', 150, 'text', true]);
const value = literal(['val', 'Value', 220, 'masked']);
const installDate = literal(['i_date', 'Installed Date', 130, 'date']);

interface AgentDetail extends InventoryTab {
  keys: readonly string[];
}

const DETAILS = new Map<string, AgentDetail>([
  [
    'r_agent_dashboard_env_list',
    {
      id: 'r_agent_dashboard_env_wksn_list',
      label: 'Environment variable',
      keys: ['env'],
      serialWidth: 50,
      columns: [computer, group, value],
    },
  ],
  [
    'r_lx_cc_computer_env_list',
    {
      id: 'r_lx_cc_computer_env_wksn',
      label: 'Environment variable',
      keys: ['env'],
      serialWidth: 50,
      columns: [computer, value],
    },
  ],
  [
    'r_agent_dashboard_sw_list',
    {
      id: 'r_agent_dashboard_sw_wksn_list',
      label: 'Software',
      keys: ['sw_name', 'pub'],
      serialWidth: 50,
      columns: [
        computer,
        group,
        ['ver', 'Version', 140],
        installDate,
        ['loc', 'Install Location', 180, 'masked'],
      ],
    },
  ],
  [
    'r_lx_cc_computer_sw_list',
    {
      id: 'r_lx_cc_computer_sw_wksn',
      label: 'Software',
      keys: ['sw_name', 'pub', 'ver'],
      serialWidth: 50,
      columns: [computer, installDate],
    },
  ],
  [
    'r_agent_dashboard_file_list',
    {
      id: 'r_agent_dashboard_file_wksn_list',
      label: 'File extension',
      keys: ['ext'],
      serialWidth: 50,
      columns: [
        computer,
        group,
        ['filename', 'File Name', 180, 'masked'],
        ['product_title', 'Product Title', 160],
        ['product_version', 'Product Version', 130],
        ['activation_status', 'Activation Status', 130],
        ['serial_number', 'Serial Number', 150, 'masked'],
        ['license_file', 'License File', 150, 'masked'],
        ['u_date', 'Date', 110, 'date'],
        ['u_time', 'Time', 90],
      ],
    },
  ],
]);

export function agentDetailFor(tab: InventoryTab): AgentDetail | undefined {
  return DETAILS.get(tab.id);
}

export function agentDetailSelection(detail: AgentDetail, row: LicenseRecord) {
  const args = detail.keys.map((key) => {
    const value = row[key];
    return typeof value === 'string' ? value : '';
  });
  if (!args[0]?.trim()) return null;
  return {
    title: `${detail.label} · ${args[0]}`,
    sql: `call esms_n.${detail.id}(${args.map(sqlString).join(',')});`,
    detail,
  };
}

export type AgentCollectionFilter = 'all' | '30' | '60' | 'custom';

export function filterAgentComputers(
  rows: LicenseRecord[],
  filter: AgentCollectionFilter,
  customDate: string,
  today = new Date(),
): LicenseRecord[] {
  if (filter === 'all') return rows;
  const cutoff =
    filter === 'custom'
      ? parseDate(customDate)
      : new Date(today.getFullYear(), today.getMonth(), today.getDate() - Number(filter));
  if (!cutoff) return rows;
  return rows.filter((row) => {
    if (row['date'] === '') return true;
    const collected = parseDate(row['date']);
    return collected && (filter === 'custom' ? collected < cutoff : collected <= cutoff);
  });
}
