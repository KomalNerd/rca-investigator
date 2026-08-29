import type { Investigation, IssueTicket } from "@/lib/types";
import { listTickets } from "./incidents";

/** Build a fresh investigation shell from a ticket (pre-triage state). */
export function createInvestigationFromTicket(ticket: IssueTicket): Investigation {
  const now = new Date().toISOString();
  return {
    id: `investigation_${ticket.id}`,
    ticket,
    status: "intake",
    stage: "intake",
    activities: [],
    createdAt: now,
    updatedAt: now,
    metrics: {},
  };
}

/** Seed investigations (one per mock incident) for first-run experience. */
export function seedInvestigations(): Investigation[] {
  return listTickets().map(createInvestigationFromTicket);
}
