import type { IssueTicket } from "@/lib/types";
import { sleep } from "@/lib/utils";
import { getScenarioByTicketId, listTickets } from "@/lib/data/incidents";
import { BaseAdapter } from "../base";
import type { IIssueTrackerAdapter } from "../interfaces";

/**
 * Mock issue-tracker adapter — models a Jira/Linear/ServiceNow style API.
 * Comments and status updates are logged to the console in the prototype.
 */
export class MockIssueTrackerAdapter
  extends BaseAdapter
  implements IIssueTrackerAdapter
{
  readonly category = "issueTracker" as const;

  async getIssue(issueId: string): Promise<IssueTicket> {
    await sleep(200);
    const scenario = getScenarioByTicketId(issueId);
    if (!scenario) {
      throw new Error(`Issue ${issueId} not found`);
    }
    return scenario.ticket;
  }

  async listIssues(): Promise<IssueTicket[]> {
    await sleep(200);
    return listTickets();
  }

  async postInvestigationComment(issueId: string, rcaSummary: string): Promise<void> {
    await sleep(200);
    // In a live adapter this would POST to /issue/{id}/comment.
    console.info(`[mock:jira] comment on ${issueId}:\n${rcaSummary}`);
  }

  async updateStatus(issueId: string, status: string): Promise<void> {
    await sleep(150);
    console.info(`[mock:jira] ${issueId} -> ${status}`);
  }
}
