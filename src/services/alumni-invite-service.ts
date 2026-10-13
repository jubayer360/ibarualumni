const INVITES_KEY = 'iba_alumni_invites';

export interface AlumniInvite {
  token: string;
  email: string;
  createdAt: string;
  usedAt: string | null;
}

function readInvites(): AlumniInvite[] {
  try {
    const raw = localStorage.getItem(INVITES_KEY);
    return raw ? (JSON.parse(raw) as AlumniInvite[]) : [];
  } catch {
    return [];
  }
}

function writeInvites(invites: AlumniInvite[]) {
  localStorage.setItem(INVITES_KEY, JSON.stringify(invites));
}

class AlumniInviteService {
  public create(email: string): AlumniInvite {
    const invite: AlumniInvite = {
      token: crypto.randomUUID(),
      email: email.trim().toLowerCase(),
      createdAt: new Date().toISOString(),
      usedAt: null,
    };
    const invites = readInvites().filter((entry) => entry.email !== invite.email || entry.usedAt);
    invites.unshift(invite);
    writeInvites(invites);
    return invite;
  }

  public get(token: string): AlumniInvite | null {
    if (!token) return null;
    return readInvites().find((entry) => entry.token === token) ?? null;
  }

  public linkFor(token: string): string {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('alumni', token);
    return url.toString();
  }

  public consume(token: string) {
    const invites = readInvites();
    const invite = invites.find((entry) => entry.token === token);
    if (!invite || invite.usedAt) return;
    invite.usedAt = new Date().toISOString();
    writeInvites(invites);
  }
}

export const alumniInviteService = new AlumniInviteService();
