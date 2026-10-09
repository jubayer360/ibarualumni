import { AuditLog } from '../types/database.types';

export const INITIAL_AUDIT_LOGS: AuditLog[] = [
  {
    id: 'log-1',
    actor_id: 'usr-admin-1',
    actor_name: 'Dr. Rafiqul Islam (Dean / Super Admin)',
    action: 'SEED_DATA_STAGED',
    entity_type: 'batch_members_staging',
    entity_id: 'batch-bb6',
    new_data: { rowCount: 54, uniqueStudents: 45, duplicateRowsFlagged: 9 },
    ip_address: '103.205.180.12',
    created_at: '2026-03-25T10:15:00Z'
  },
  {
    id: 'log-2',
    actor_id: 'usr-admin-1',
    actor_name: 'System Duplicate Engine',
    action: 'DUPLICATE_CATEGORIZATION_COMPLETED',
    entity_type: 'batch_members_staging',
    entity_id: 'batch-bb6',
    new_data: { 
      exactCopies: 6, 
      contactConflicts: 2, 
      nameDiscrepancies: 2 
    },
    ip_address: '127.0.0.1',
    created_at: '2026-03-25T10:15:05Z'
  }
];

class AuditService {
  private logs: AuditLog[] = [...INITIAL_AUDIT_LOGS];

  public getLogs(): AuditLog[] {
    return [...this.logs].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  public logAction(
    action: string,
    entityType: string,
    entityId: string,
    newData?: Record<string, unknown>,
    oldData?: Record<string, unknown>,
    actorName: string = 'Admin Staff'
  ) {
    const log: AuditLog = {
      id: `log-${Date.now()}`,
      actor_name: actorName,
      action,
      entity_type: entityType,
      entity_id: entityId,
      new_data: newData,
      old_data: oldData,
      ip_address: '103.205.180.14',
      created_at: new Date().toISOString()
    };
    this.logs.unshift(log);
  }
}

export const auditService = new AuditService();
