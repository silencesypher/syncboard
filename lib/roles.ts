// Role rules, shared by the API (which ENFORCES them) and the browser (which only
// uses them to hide buttons you can't use). No server code in here, so the
// browser can import it too: one copy of the rules, so the two can't disagree.
import type { Role } from '@/types';

// Higher number = more power. OWNER can do everything an ADMIN can, and more.
const roleRank: Record<Role, number> = { MEMBER: 1, ADMIN: 2, OWNER: 3 };

/** Is `role` at least `minimum`? */
export function hasRole(role: Role, minimum: Role): boolean {
  return roleRank[role] >= roleRank[minimum];
}

/**
 * Is `role` strictly above `other`? The rule for managing people:
 * you can only add, change or remove people BELOW you, and only give out roles below
 * your own. So an admin can manage members but not other admins, and nobody can
 * make someone as powerful as themselves.
 */
export function outranks(role: Role, other: Role): boolean {
  return roleRank[role] > roleRank[other];
}

/** The roles `role` may give to others (OWNER -> ADMIN, MEMBER; ADMIN -> MEMBER) */
export function assignableRoles(role: Role): Role[] {
  return (['ADMIN', 'MEMBER'] as const).filter((r) => outranks(role, r));
}

export const roleLabels: Record<Role, string> = { OWNER: 'Owner', ADMIN: 'Admin', MEMBER: 'Member' };
