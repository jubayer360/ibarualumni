/**
 * Suggestions & corrections on company pages and alumni profiles (migration 050).
 * Any signed-in member can suggest; only linked alumni can flag something as wrong.
 */
import { PersonCard, rpc } from './member-tools-service';

export type CorrectionTarget = 'company' | 'profile';
export type CorrectionKind = 'suggestion' | 'flag';
export type CorrectionField = 'name' | 'role' | 'company' | 'batch' | 'logo' | 'website' | 'location' | 'description' | 'other';

export interface Correction {
  id: string;
  kind: CorrectionKind;
  field: CorrectionField;
  message: string;
  status: 'open' | 'resolved' | 'dismissed';
  created_at: string;
  mine: boolean;
  author: PersonCard | null;
  author_linked: boolean;
}

export interface CorrectionNotice {
  id: string;
  kind: CorrectionKind;
  message: string;
  created_at: string;
  target_type: CorrectionTarget;
  target_slug: string;
  target_label: string;
}

export async function listCorrections(type: CorrectionTarget, key: string): Promise<{ can_flag: boolean; items: Correction[] }> {
  return rpc('corrections_list', { p_target_type: type, p_target_key: key });
}

export async function submitCorrection(input: { type: CorrectionTarget; key: string; label: string; kind: CorrectionKind; field: CorrectionField; message: string }): Promise<void> {
  await rpc('correction_submit', {
    p_target_type: input.type,
    p_target_key: input.key,
    p_target_label: input.label,
    p_kind: input.kind,
    p_field: input.field,
    p_message: input.message,
  });
}

export async function withdrawCorrection(id: string): Promise<void> {
  await rpc('correction_withdraw', { p_id: id });
}

export async function loadMyCorrectionNotices(): Promise<CorrectionNotice[]> {
  return (await rpc<{ notices: CorrectionNotice[] }>('corrections_notices')).notices || [];
}
