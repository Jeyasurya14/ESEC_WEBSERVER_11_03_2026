import { ChangeDetectionStrategy, Component } from '@angular/core';
import { GRID_REPORT_IMPORTS, GridReport } from '../../../shared/grid/grid-report';
import { ReportData, ReportQuery } from '../../../shared/report-state/report-data';
import { GroupMemberRow, groupMemberCall, groupMemberColumns } from './group-member.data';

@Component({
  selector: 'app-license-group-member',
  imports: GRID_REPORT_IMPORTS,
  templateUrl: '../../../shared/grid/grid-report.html',
  host: { class: 'report-page report-fill' },
  providers: [ReportData],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupMember extends GridReport<GroupMemberRow> {
  protected readonly label = 'Group member';
  protected readonly columns = groupMemberColumns();

  protected query(): ReportQuery<GroupMemberRow> {
    return { kind: 'load', sql: groupMemberCall() };
  }
}
