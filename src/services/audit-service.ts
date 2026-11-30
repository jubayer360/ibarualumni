import { getSupabase } from '../lib/supabase';
import { adminAuthService } from './admin-auth-service';
import { AuditLog } from '../types/database.types';
import { isValidUUID } from '../lib/uuid';

type ActivityRow = {
  id: string;
  actor_user_id?: string | null;
  actor_role?: string | null;
  actor_email?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  profile_id?: string | null;
  submission_id?: string | null;
  before_data?: Record<string, unknown> | null;
  after_data?: Record<string, unknown> | null;
  source?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
};

const DECISION_ACTIONS = new Set([
  'SUBMISSION_REJECTED',
  'SUBMISSION_RETURNED_FOR_CHANGES',
  'PROFILE_UPDATE_REJECTED',
  'PROFILE_UPDATE_CHANGES_REQUESTED',
]);

function mapRow(row: ActivityRow): AuditLog {
  const email = row.actor_email?.trim();
  const role = row.actor_role?.trim();
  return {
    id: row.id,
    actor_id: row.actor_user_id || undefined,
    // The main Super Admin's email is withheld from other admins; show the role instead.
    actor_name: email || (role === 'super_admin' ? 'Super Admin' : role === 'admin' ? 'Admin' : role) || 'System',
    actor_role: role || undefined,
    action: row.action,
    entity_type: row.entity_type,
    entity_id: row.entity_id || '',
    profile_id: row.profile_id,
    submission_id: row.submission_id,
    old_data: row.before_data,
    new_data: row.after_data,
    metadata: row.metadata || undefined,
    source: row.source || undefined,
    created_at: row.created_at,
  };
}

class AuditService {
  private logs: AuditLog[] = [];
  private error: string | null = null;
  private loading = false;
  private listeners = new Set<() => void>();
  private watching = false;

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // A view unmounted during refresh.
      }
    });
  }

  public getLogs(): AuditLog[] {
    return this.logs;
  }

  public getError(): string | null {
    return this.error;
  }

  public isLoading(): boolean {
    return this.loading;
  }

  public async refresh(): Promise<void> {
    const client = getSupabase();
    if (!client) {
      this.loading = false;
      this.error = 'Supabase is not connected.';
      this.logs = [];
      this.notify();
      return;
    }

    this.loading = true;
    this.notify();

    const session = await adminAuthService.ensureSupabaseSession();
    if (!session.ok) {
      this.loading = false;
      this.error = session.error || 'Sign in as Super Admin to read the activity log.';
      this.notify();
      return;
    }

    const { data, error } = await client.rpc('list_activity_log', { p_limit: 300 });
    this.loading = false;

    if (error) {
      this.error = error.message;
      this.notify();
      return;
    }

    const rows = Array.isArray(data) ? data : [];
    this.error = null;
    this.logs = rows.map((row) => mapRow(row as ActivityRow));
    this.notify();
    this.watch();
  }

  private watch() {
    if (this.watching) return;
    const client = getSupabase();
    if (!client) return;
    this.watching = true;
    client
      .channel('activity-log')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'audit_logs' }, () => {
        void this.refresh();
      })
      .subscribe();
  }

  public async recordDecision(
    action: string,
    entityType: string,
    entityId: string | null,
    after: Record<string, unknown>
  ): Promise<void> {
    if (!DECISION_ACTIONS.has(action)) return;
    const client = getSupabase();
    if (!client) return;
    const { error } = await client.rpc('record_activity', {
      p_action: action,
      p_entity_type: entityType,
      p_entity_id: entityId && isValidUUID(entityId) ? entityId : null,
      p_after: after,
    });
    if (error) {
      console.warn(`[activity] ${action}: ${error.message}`);
      return;
    }
    await this.refresh();
  }

  public logAction(
    action: string,
    entityType: string,
    entityId: string,
    newData?: Record<string, unknown>,
    _oldData?: Record<string, unknown>,
    actorName: string = 'Admin Staff'
  ) {
    if (!action.includes('REJECT') && !action.includes('CHANGES_REQUESTED')) return;
    const decision = action.includes('REJECT')
      ? (entityType.includes('submission') ? 'SUBMISSION_REJECTED' : 'PROFILE_UPDATE_REJECTED')
      : (entityType.includes('submission') ? 'SUBMISSION_RETURNED_FOR_CHANGES' : 'PROFILE_UPDATE_CHANGES_REQUESTED');
    void this.recordDecision(decision, entityType.includes('submission') ? 'submissions' : 'alumni_profiles', entityId, {
      ...(newData || {}),
      actor_name: actorName,
      local_id: entityId,
    });
  }
}

export const auditService = new AuditService();
