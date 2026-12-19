export type UserRole = "user" | "support" | "admin";
export type SupportLevel = "L1" | "L2" | "L3";

export interface Profile {
  version: number;
  id: string;
  email: string;
  fname: string;
  lname: string;
  role: UserRole;
  support_level: SupportLevel | null;
  is_active: boolean;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
  expires_in: number;
}

export interface SessionView {
  id: string;
  created_at: string;
  last_used_at: string;
  expires_at: string;
}

export type TicketStatus = "open" | "in_progress" | "closed";
export type TicketPriority = "low" | "medium" | "high";

export interface Ticket {
  archived: boolean;
  id: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  support_level: SupportLevel;
  assigned_to_id: string | null;
  assigned_to: Pick<Profile, "id" | "fname" | "lname"> | null;
  created_at: string;
  updated_at: string;
}

export interface TicketSummary {
  total: number;
  open: number;
  in_progress: number;
  closed: number;
  recent: Ticket[];
}

export interface TicketCategory {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface StatusHistory {
  id: string;
  ticket_id: string;
  old_status: TicketStatus | null;
  new_status: TicketStatus;
  changed_by_id: string;
  created_at: string;
}

export interface AssignmentHistory {
  id: string;
  ticket_id: string;
  action: "created" | "taken" | "assigned" | "reassigned" | "unassigned" | "escalated" | "level_changed" | "migration";
  old_support_level: SupportLevel | null;
  new_support_level: SupportLevel;
  old_assigned_to_id: string | null;
  new_assigned_to_id: string | null;
  reason: string | null;
  changed_by_id: string | null;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  ticket_id: string;
  author_id: string;
  content: string;
  created_at: string;
}

export type NotificationType =
  | "ticket_created"
  | "ticket_updated"
  | "ticket_status_changed"
  | "ticket_assigned"
  | "chat_message";

export interface Notification {
  id: string;
  recipient_id: string;
  ticket_id: string | null;
  type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}
