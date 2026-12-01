import {
  cellLink,
  columnGroup,
  dateColumn,
  numberColumn,
  rowNumberColumn,
  textColumn,
  type Column,
} from '../../shared/grid/columns';
import type { LicenseRecord } from '../license/shared/report-helpers';

type AgentField = readonly [
  field: string,
  name: string,
  width: number,
  type?: 'text' | 'number' | 'date' | 'masked',
  hide?: boolean,
];
type AgentGroup = { label: string; fields: readonly AgentField[] };
type AgentColumn = AgentField | AgentGroup;
export interface InventoryTab {
  id: string;
  label: string;
  serialWidth: number;
  columns: readonly AgentColumn[];
}

function machineFields(
  computerWidth: number,
  macWidth: number,
  serialWidth: number,
  groupWidth?: number,
): AgentField[] {
  const columns: AgentField[] = [['wksn', 'Computer', computerWidth, 'masked']];
  if (groupWidth) columns.push(['grp', 'Group', groupWidth, 'text', true]);
  columns.push(
    ['ip', 'IP', 100, 'masked'],
    ['macid', 'Mac Id', macWidth, 'masked'],
    ['serialno', 'Serial No.', serialWidth, 'masked'],
  );
  return columns;
}

const windowsMachine = machineFields(140, 150, 130, 150);
const linuxMachine = machineFields(140, 150, 130);
const status: AgentGroup = {
  label: 'Status',
  fields: [
    ['a_status', 'Agent', 98, 'text', true],
    ['c_status', 'Client', 90, 'text', true],
  ],
};
const environment: AgentField[] = [
  ['env', 'Variable', 350],
  ['w_count', 'Computer Count', 150, 'number'],
];
const computerCount: AgentField = ['w_count', 'Computer Count', 150, 'number'];
const driveName: AgentField = ['FriendlyName', 'Name', 270, 'masked'];
const diskSerial: AgentField = ['DiskSerialNumber', 'Disk Serial Number', 290, 'masked'];
const health: AgentField = ['HealthStatus', 'Health Status', 150];

const WINDOWS: readonly InventoryTab[] = [
  {
    id: 'r_asset_workstation_computer',
    label: 'Computer',
    serialWidth: 40,
    columns: [
      ...machineFields(110, 138, 95, 150),
      ['os', 'Operating System', 185],
      ['ram', 'RAM', 75],
      ['ncore', 'Core', 70, 'number'],
      ['nproc', 'Logical Processor', 80, 'number'],
      {
        label: 'Last Updated',
        fields: [
          ['date', 'Date', 95, 'date'],
          ['u_time', 'Time', 70],
        ],
      },
      status,
    ],
  },
  {
    id: 'r_agent_dashboard_env_list',
    label: 'Environment Variables',
    serialWidth: 60,
    columns: environment,
  },
  {
    id: 'r_agent_dashboard_sw_list',
    label: 'Software',
    serialWidth: 60,
    columns: [['sw_name', 'Software Name', 245], ['pub', 'Publisher', 280], computerCount],
  },
  {
    id: 'r_agent_dashboard_user_list',
    label: 'User',
    serialWidth: 60,
    columns: [['user_id', 'Id', 210, 'masked'], computerCount],
  },
  {
    id: 'r_agent_dashboard_file_list',
    label: 'File',
    serialWidth: 60,
    columns: [
      {
        label: 'File',
        fields: [
          ['ext', 'Extension', 260],
          ['w_count', 'Count', 100, 'number'],
        ],
      },
    ],
  },
  {
    id: 'r_agent_dashboard_drive_details',
    label: 'Drive Details',
    serialWidth: 50,
    columns: [
      ...machineFields(140, 150, 95, 125),
      ['ram', 'RAM', 90],
      driveName,
      diskSerial,
      ['Manufacturer', 'Manufacturer', 170],
      ['MediaType', 'Media Type', 120],
      health,
      ['Size', 'Size (GB)', 100],
    ],
  },
  {
    id: 'r_agent_dashboard_disk_usage',
    label: 'Disk Usage',
    serialWidth: 50,
    columns: [
      ...windowsMachine,
      ['ram', 'RAM', 90],
      {
        label: 'Disk',
        fields: [
          ['DiskNumber', 'Number', 110],
          ['DiskModel', 'Model', 270],
        ],
      },
      ['DriveLetter', 'Drive Letter', 130],
      ['VolumeName', 'Volume Name', 150, 'masked'],
      ['Size', 'Size (GB)', 100],
      ['FreeSize', 'Free Size (GB)', 130],
    ],
  },
];

const LINUX: readonly InventoryTab[] = [
  {
    id: 'r_lx_cc_computer',
    label: 'Computer',
    serialWidth: 60,
    columns: [
      ...linuxMachine,
      ['os', 'Operating System', 200],
      ['ram', 'RAM', 90],
      ['ncore', 'Core', 70, 'number'],
      ['nproc', 'Logical Processor', 100, 'number'],
      {
        label: 'Last Updated',
        fields: [
          ['date', 'Date', 98, 'date'],
          ['u_time', 'Time', 90],
        ],
      },
      status,
    ],
  },
  {
    id: 'r_lx_cc_computer_env_list',
    label: 'Environment Variables',
    serialWidth: 60,
    columns: environment,
  },
  {
    id: 'r_lx_cc_computer_sw_list',
    label: 'Software',
    serialWidth: 60,
    columns: [
      ['sw_name', 'Software Name', 415],
      ['pub', 'Publisher', 280],
      ['ver', 'Version', 150],
      computerCount,
    ],
  },
  {
    id: 'r_lx_cc_computer_user_list',
    label: 'User',
    serialWidth: 60,
    columns: [['user_id', 'Id', 160, 'masked'], computerCount],
  },
  {
    id: 'r_lx_cc_computer_dd_details',
    label: 'Drive Details',
    serialWidth: 50,
    columns: [
      ...linuxMachine,
      ['ram', 'RAM', 90],
      driveName,
      diskSerial,
      ['Manufacturer', 'Manufacturer', 180],
      ['MediaType', 'Media Type', 170],
      health,
      ['Size', 'Size', 100],
    ],
  },
  {
    id: 'r_lx_cc_computer_du_usage',
    label: 'Disk Usage',
    serialWidth: 50,
    columns: [
      ...machineFields(140, 150, 305),
      ['ram', 'RAM', 90],
      ['filesystem', 'File System', 205],
      ['Size', 'Size', 115],
      ['mounted_on', 'Mounted On', 240, 'masked'],
      ['available', 'Available', 190],
      ['used', 'Used', 100],
      ['usedpercentage', 'Used %', 100],
    ],
  },
];

export function agentInventoryTabs(linux: boolean): readonly InventoryTab[] {
  return linux ? LINUX : WINDOWS;
}

export function agentInventoryFields(tab: InventoryTab): string[] {
  return tab.columns
    .flatMap((column) => ('fields' in column ? column.fields : [column]))
    .filter(([, , , type]) => type !== 'masked')
    .map(([field]) => field);
}

export function agentInventoryColumns(
  tab: InventoryTab,
  selectCount?: (row: LicenseRecord) => void,
): Column<LicenseRecord>[] {
  const fieldColumn = (field: AgentField) => {
    const column = inventoryColumn(field);
    return field[0] === 'w_count' && selectCount ? cellLink(column, selectCount) : column;
  };
  return [
    { ...rowNumberColumn(), width: tab.serialWidth, pinned: null, lockPosition: 'left' },
    ...tab.columns.map((column) =>
      'fields' in column
        ? columnGroup(column.label, column.fields.map(fieldColumn))
        : fieldColumn(column),
    ),
  ];
}

function inventoryColumn([field, label, width, type, hide]: AgentField) {
  const options = { width, hide };
  switch (type) {
    case 'masked':
      // Use the legacy masking marker without sending identifiers to grid search or exports.
      return {
        colId: field,
        headerName: label,
        ...options,
        valueGetter: () => 'GDPR',
        filter: false,
      };
    case 'date':
      return dateColumn<LicenseRecord>(field, label, options);
    case 'number':
      return numberColumn<LicenseRecord>(field, label, options);
    default:
      return textColumn<LicenseRecord>(field, label, options);
  }
}
