/**
 * Member tools: saved drafts (CGPA, CV, cover page), trackers, Ask an alumnus
 * and the opportunities board. Every call goes through a SECURITY DEFINER RPC
 * (migration 049) with the member's session token, so a member only ever
 * reads or writes their own rows.
 */
import { getSupabase, profilePhotoPublicUrl } from '../lib/supabase';
import { getStudentSession } from '../lib/session';

export type ToolStatus = 'invalid_session' | 'not_member' | 'offline' | 'error' | string;

export class ToolError extends Error {
  status: ToolStatus;
  constructor(status: ToolStatus, message?: string) {
    super(message || status);
    this.status = status;
  }
}

export async function rpc<T = Record<string, unknown>>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const client = getSupabase();
  const token = getStudentSession()?.token;
  if (!client) throw new ToolError('offline', 'The directory is offline right now.');
  if (!token) throw new ToolError('invalid_session', 'Log in again to use this tool.');
  const { data, error } = await client.rpc(name, { p_token: token, ...args });
  if (error) throw new ToolError('error', error.message);
  const body = (data || {}) as { success?: boolean; status?: string };
  if (!body.success) throw new ToolError(body.status || 'error');
  return data as T;
}

export function toolErrorMessage(error: unknown): string {
  const status = error instanceof ToolError ? error.status : 'error';
  switch (status) {
    case 'invalid_session': return 'Your session ended. Log in again to continue.';
    case 'not_member': return 'This is for verified members. It opens once an admin verifies your profile.';
    case 'offline': return 'The directory is offline right now. Try again in a moment.';
    case 'too_many': return 'You have hit today\'s limit. Try again tomorrow.';
    case 'already_open': return 'You already have an open request with this alumnus.';
    case 'alumni_only': return 'Only alumni can post opportunities.';
    case 'limit_reached': return 'You have reached the limit for this list.';
    case 'invalid_input': return 'Some details are missing. Check the form and try again.';
    case 'not_found': return 'That item no longer exists.';
    case 'not_linked': return 'Only alumni who work or worked here, or are linked to this profile, can flag it. You can still send a suggestion.';
    default: return 'Something went wrong. Try again.';
  }
}

// ------------------------------------------------------------ saved drafts

export type ToolKey = 'cgpa' | 'cv' | 'cover';

export async function loadToolState<T>(tool: ToolKey): Promise<T | null> {
  const res = await rpc<{ data: T | null }>('tool_state_get', { p_tool: tool });
  return res.data ?? null;
}

export async function saveToolState(tool: ToolKey, data: unknown): Promise<void> {
  await rpc('tool_state_save', { p_tool: tool, p_data: data });
}

// ---------------------------------------------------------------- trackers

export type TrackerTemplate = 'exam' | 'internship' | 'job' | 'goal' | 'custom';

export interface TrackerItem {
  id: string;
  title: string;
  organization: string | null;
  status: string;
  due_date: string | null;
  link: string | null;
  notes: string | null;
  sort_order: number;
}

export interface Tracker {
  id: string;
  title: string;
  template: TrackerTemplate;
  created_at: string;
  items: TrackerItem[];
}

export type TrackerItemInput = Partial<Omit<TrackerItem, 'sort_order'>> & { title: string };

export async function listTrackers(): Promise<Tracker[]> {
  return (await rpc<{ trackers: Tracker[] }>('trackers_list')).trackers;
}

export async function createTracker(title: string, template: TrackerTemplate, items: TrackerItemInput[] = []): Promise<string> {
  return (await rpc<{ id: string }>('tracker_create', { p_title: title, p_template: template, p_items: items })).id;
}

export async function renameTracker(id: string, title: string): Promise<void> {
  await rpc('tracker_rename', { p_tracker_id: id, p_title: title });
}

export async function deleteTracker(id: string): Promise<void> {
  await rpc('tracker_delete', { p_tracker_id: id });
}

export async function saveTrackerItem(trackerId: string, item: TrackerItemInput): Promise<string> {
  return (await rpc<{ id: string }>('tracker_item_save', { p_tracker_id: trackerId, p_item: item })).id;
}

export async function deleteTrackerItem(id: string): Promise<void> {
  await rpc('tracker_item_delete', { p_item_id: id });
}

// ---------------------------------------------------------- Ask an alumnus

export interface PersonCard {
  id: string;
  public_uid: string | null;
  full_name: string;
  batch_name: string | null;
  photo_path: string | null;
  current_role: { title: string | null; organization: string | null } | null;
  /** Contact details, sent only in the Ask Alumni list for verified members. */
  contact_email?: string | null;
  phone?: string | null;
  facebook_url?: string | null;
}

export function personPhoto(person: PersonCard | null | undefined): string {
  return person?.photo_path ? profilePhotoPublicUrl(person.photo_path) : '';
}

export function personRole(person: PersonCard | null | undefined): string {
  const role = person?.current_role;
  if (!role) return '';
  return [role.title, role.organization].filter(Boolean).join(' at ');
}

export type AdviceKind = 'advice' | 'cv_review' | 'reference';
export type AdviceStatus = 'pending' | 'accepted' | 'declined' | 'answered';

export interface AdviceRequest {
  id: string;
  kind: AdviceKind;
  subject: string;
  message: string;
  cv_link: string | null;
  status: AdviceStatus;
  reply: string | null;
  created_at: string;
  updated_at: string;
  person: PersonCard;
}

export interface AdviceInbox {
  is_alumnus: boolean;
  sent: AdviceRequest[];
  received: AdviceRequest[];
}

export async function listAlumniForAdvice(): Promise<PersonCard[]> {
  return (await rpc<{ alumni: PersonCard[] }>('advice_alumni_list')).alumni;
}

export async function sendAdviceRequest(input: { to: string; kind: AdviceKind; subject: string; message: string; cvLink?: string }): Promise<void> {
  await rpc('advice_request_send', {
    p_to: input.to,
    p_kind: input.kind,
    p_subject: input.subject,
    p_message: input.message,
    p_cv_link: input.cvLink || null,
  });
}

export async function loadAdviceInbox(): Promise<AdviceInbox> {
  return rpc<AdviceInbox>('advice_requests_mine');
}

export async function respondToAdvice(id: string, status: 'accepted' | 'declined' | 'answered', reply?: string): Promise<void> {
  await rpc('advice_request_respond', { p_id: id, p_status: status, p_reply: reply || null });
}

export async function withdrawAdvice(id: string): Promise<void> {
  await rpc('advice_request_withdraw', { p_id: id });
}

// ------------------------------------------------------- opportunities

export type OpportunityKind = 'job' | 'internship';

export interface Opportunity {
  id: string;
  kind: OpportunityKind;
  title: string;
  organization: string;
  location: string | null;
  apply_url: string | null;
  deadline: string | null;
  description: string | null;
  is_open: boolean;
  created_at: string;
  is_mine: boolean;
  poster: PersonCard;
}

export type OpportunityInput = {
  id?: string;
  kind: OpportunityKind;
  title: string;
  organization: string;
  location?: string;
  apply_url?: string;
  deadline?: string;
  description?: string;
  is_open?: boolean;
};

export async function listOpportunities(): Promise<{ can_post: boolean; opportunities: Opportunity[] }> {
  return rpc('opportunities_list');
}

export async function saveOpportunity(post: OpportunityInput): Promise<string> {
  return (await rpc<{ id: string }>('opportunity_save', { p_post: post })).id;
}

export async function deleteOpportunity(id: string): Promise<void> {
  await rpc('opportunity_delete', { p_id: id });
}
