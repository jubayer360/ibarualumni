import { ComprehensiveAlumniRecord } from '../data/mock-dataset';
import { profileService } from './profile-service';
import { stagingService } from './staging-service';

const ACCOUNTS_KEY = 'iba_student_accounts';

export interface StudentAccount {
  studentId: string;
  email: string;
  profileId: string;
  slug: string;
  displayName: string;
  record: ComprehensiveAlumniRecord;
}

function readAccounts(): StudentAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as StudentAccount[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StudentAccount[]) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

class AccountService {
  public register(account: StudentAccount) {
    const accounts = readAccounts().filter((entry) => entry.studentId !== account.studentId);
    accounts.unshift(account);
    writeAccounts(accounts);
  }

  public login(studentId: string, email: string): { ok: true; account: StudentAccount } | { ok: false; message: string } {
    const sId = studentId.trim();
    const cleanEmail = email.trim().toLowerCase();
    const saved = readAccounts().find(
      (entry) => entry.studentId === sId && entry.email.toLowerCase() === cleanEmail
    );

    if (saved) {
      if (!profileService.getEditableRecordById(saved.profileId)) {
        profileService.createProfile(saved.record);
      }
      return { ok: true, account: saved };
    }

    const member = stagingService.findMemberByStudentId(sId);
    if (!member) {
      return { ok: false, message: 'No account matches this student ID. Sign up first.' };
    }

    const emailMatches =
      member.seed_email?.toLowerCase() === cleanEmail ||
      member.secondary_email?.toLowerCase() === cleanEmail;
    if (!emailMatches) {
      return { ok: false, message: 'That email does not match this student ID.' };
    }
    if (member.claim_status !== 'claimed') {
      return { ok: false, message: 'This student ID does not have an account yet. Sign up first.' };
    }

    const profileId = `prof-${member.student_id}`;
    const record = profileService.getEditableRecordById(profileId);
    if (!record) {
      return { ok: false, message: 'Sign up on this browser first, then you can log in here.' };
    }

    const account: StudentAccount = {
      studentId: sId,
      email: cleanEmail,
      profileId,
      slug: record.profile.slug,
      displayName: record.profile.display_name,
      record,
    };
    this.register(account);
    return { ok: true, account };
  }
}

export const accountService = new AccountService();
