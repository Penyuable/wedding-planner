export type EventStatus = 'draft' | 'planning' | 'ready' | 'ongoing' | 'completed' | 'cancelled' | 'archived';
export interface Organization { id: string; name: string; created_at: string }
export interface EventRecord {
  id: string; organization_id: string; name: string; category: string; starts_at: string; ends_at: string;
  timezone: string; venue: string; address: string; description: string; status: EventStatus; revision: number;
}
export interface Permissions { read: boolean; write: boolean; manage: boolean; finance: boolean; contacts: boolean }
export interface Page<T> { items: T[]; total: number; page: number; limit: number }
export interface Activity {
  id: string; event_id: string; title: string; duration_minutes: number; priority: number; required: boolean;
  fixed_start: string | null; starts_at: string | null; ends_at: string | null; buffer_minutes: number;
  transition_minutes: number; dependencies: string[]; resources: string[]; pic: string; vendor: string;
  location: string; notes: string; sort_order: number; status: string; actual_start: string | null; actual_end: string | null;
  pic_user_id?: string | null; vendor_user_id?: string | null; client_visible?: boolean;
}
export interface ScheduleItem { activity_id: string; starts_at: string; ends_at: string }
export interface ScheduleResult {
  algorithm_version: string; items: ScheduleItem[]; conflicts: string[]; warnings: string[];
  unscheduled: { activity_id: string; title: string; reason: string; required: boolean }[];
  valid: boolean; total_minutes: number;
  changes?: {activity_id:string;title:string;previous_start:string|null;proposed_start:string;shift_minutes:number|null}[];
}
export interface ScheduleGeneration { id: string; event_id: string; event_revision: number; result: ScheduleResult; applied_at: string | null; created_at: string }
export interface TaskRecord { id: string; title: string; status: string; priority: string; due_at: string | null; assigned_to: string; notes: string }
export interface BudgetRecord { id: string; category: string; estimated: number; actual: number }
export interface ExpenseRecord { id: string; category: string; title: string; amount: number; paid_amount: number; due_at: string | null }
export interface VendorRecord { id: string; name: string; category: string; contact: string; notes: string }
export interface GuestRecord { id: string; name: string; category: string; contact: string; rsvp: string; guests_count: number; table_name: string }
export interface Invitation { id: string; email: string; role: string; event_id: string | null; organization_id: string; expires_at: string; accepted_at: string | null }
export interface EventMember { user_id: string; role: string; display_name?: string }
export interface BudgetSummary { estimated: number; actual: number; paid: number; remaining: number; outstanding: number }
export interface NotificationRecord { id: string; user_id: string; event_id: string | null; message: string; read_at: string | null; created_at: string }
export interface CalendarEventItem { id: string; name: string; starts_at: string; ends_at: string; status: string; venue: string }
export interface CalendarTaskItem { id: string; event_id: string; title: string; due_at: string; status: string; priority: string }
export interface CalendarExpenseItem { id: string; event_id: string; title: string; due_at: string; amount: number }
export interface CalendarData { events: CalendarEventItem[]; tasks: CalendarTaskItem[]; expenses: CalendarExpenseItem[] }
