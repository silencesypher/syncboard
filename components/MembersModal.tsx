'use client';

import { useState } from 'react';
import { LogOut, UserPlus, X } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { sendJson } from '@/lib/sendJson';
import { assignableRoles, outranks, roleLabels } from '@/lib/roles';
import { cn } from '@/lib/utils';
import { useBoardStore } from '@/store/boardStore';
import type { BoardMemberWithUser, Role } from '@/types';

interface MembersModalProps {
  boardId: string;
  members: BoardMemberWithUser[];
  myId: string;
  myRole: Role;
  onClose: () => void;
  /** We left the board */
  onLeft: () => void;
}

const roleOrder: Record<Role, number> = { OWNER: 0, ADMIN: 1, MEMBER: 2 };

/**
 * Who is on the board, and (for owners and admins) adding people, changing roles
 * and removing people. Unlike tasks, nothing here is optimistic: we WAIT for the
 * server before changing the screen. Permissions are security, not convenience,
 * so showing "Bob is an admin" before the server agreed would be misleading.
 */
export default function MembersModal({ boardId, members, myId, myRole, onClose, onLeft }: MembersModalProps) {
  const { addMember, setMemberRole, removeMember } = useBoardStore.getState();
  const canAdd = assignableRoles(myRole).length > 0; // owners and admins
  const roleChoices = assignableRoles(myRole);

  const [email, setEmail] = useState('');
  const [newRole, setNewRole] = useState<Role>('MEMBER');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');
  const [added, setAdded] = useState('');

  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmingUserId, setConfirmingUserId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ userId: string; message: string } | null>(null);

  const sorted = [...members].sort(
    (a, b) => roleOrder[a.role] - roleOrder[b.role] || a.joinedAt.localeCompare(b.joinedAt)
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setAdding(true);
    setAddError('');
    setAdded('');
    const result = await sendJson<BoardMemberWithUser>(`/api/boards/${boardId}/members`, 'POST', { email, role: newRole });
    setAdding(false);
    if (!result.ok) {
      setAddError(result.error);
      return;
    }
    addMember(result.data);
    setAdded(`${result.data.user.name ?? result.data.user.email} was added`);
    setEmail('');
  };

  // Runs one change for one person, showing errors next to that person
  const runForMember = async (userId: string, request: () => Promise<{ ok: boolean; error?: string }>, onSuccess: () => void) => {
    setBusyUserId(userId);
    setRowError(null);
    const result = await request();
    setBusyUserId(null);
    setConfirmingUserId(null);
    if (!result.ok) setRowError({ userId, message: result.error ?? 'Something went wrong' });
    else onSuccess();
  };

  const changeRole = (member: BoardMemberWithUser, role: Role) =>
    runForMember(
      member.userId,
      () => sendJson(`/api/boards/${boardId}/members/${member.userId}`, 'PUT', { role }),
      () => setMemberRole(member.userId, role)
    );

  const remove = (member: BoardMemberWithUser) =>
    runForMember(
      member.userId,
      () => sendJson(`/api/boards/${boardId}/members/${member.userId}`, 'DELETE'),
      () => (member.userId === myId ? onLeft() : removeMember(member.userId))
    );

  return (
    <Modal onClose={onClose} maxWidth="max-w-lg">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg font-semibold">Board members ({members.length})</h2>
        <button onClick={onClose} aria-label="Close" className="p-1 rounded-md text-surface-400 hover:text-white hover:bg-surface-800">
          <X className="w-5 h-5" />
        </button>
      </div>

      {canAdd && (
        <form onSubmit={handleAdd} className="mb-5">
          <div className="flex gap-2 items-start">
            <div className="flex-1">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teammate@example.com"
                aria-label="Email of the person to add"
                error={addError}
              />
            </div>
            {roleChoices.length > 1 && (
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as Role)}
                aria-label="Role for the new member"
                className="bg-surface-800/50 border border-surface-700/50 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
              >
                {roleChoices.map((r) => (
                  <option key={r} value={r}>
                    {roleLabels[r]}
                  </option>
                ))}
              </select>
            )}
            <Button type="submit" disabled={adding || !email.trim()} className="flex-shrink-0">
              <UserPlus className="w-4 h-4 mr-1.5" />
              {adding ? 'Adding...' : 'Add'}
            </Button>
          </div>
          {added && <p className="text-xs text-green-400 mt-2">{added}</p>}
          <p className="text-xs text-surface-500 mt-2">They need a SyncBoard account. They&apos;ll see this board on their dashboard right away.</p>
        </form>
      )}

      <ul className="space-y-1 max-h-[50vh] overflow-y-auto -mx-2">
        {sorted.map((member) => {
          const isMe = member.userId === myId;
          const canManage = !isMe && outranks(myRole, member.role);
          const busy = busyUserId === member.userId;
          const confirming = confirmingUserId === member.userId;

          return (
            <li key={member.userId} className="px-2 py-2 rounded-lg hover:bg-surface-800/40">
              <div className="flex items-center gap-3">
                <Avatar name={member.user.name} image={member.user.image} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {member.user.name ?? member.user.email}
                    {isMe && <span className="text-surface-500 font-normal"> (you)</span>}
                  </p>
                  <p className="text-xs text-surface-500 truncate">{member.user.email}</p>
                </div>

                {canManage && roleChoices.length > 1 ? (
                  <select
                    value={member.role}
                    disabled={busy}
                    onChange={(e) => changeRole(member, e.target.value as Role)}
                    aria-label={`Role of ${member.user.name ?? member.user.email}`}
                    className="bg-surface-800/50 border border-surface-700/50 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                  >
                    {roleChoices.map((r) => (
                      <option key={r} value={r}>
                        {roleLabels[r]}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span
                    className={cn(
                      'text-xs px-2 py-0.5 rounded-full',
                      member.role === 'OWNER' ? 'bg-brand-500/15 text-brand-300' : 'bg-surface-800 text-surface-400'
                    )}
                  >
                    {roleLabels[member.role]}
                  </span>
                )}

                {/* Remove someone below you, or leave (everyone except the owner) */}
                {(canManage || (isMe && member.role !== 'OWNER')) &&
                  (confirming ? (
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="danger" disabled={busy} onClick={() => remove(member)}>
                        {busy ? '...' : isMe ? 'Leave' : 'Remove'}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmingUserId(null)}>
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmingUserId(member.userId)}
                      aria-label={isMe ? 'Leave this board' : `Remove ${member.user.name ?? member.user.email}`}
                      title={isMe ? 'Leave this board' : 'Remove from board'}
                      className="p-1.5 rounded-md text-surface-500 hover:text-red-400 hover:bg-red-500/10"
                    >
                      {isMe ? <LogOut className="w-4 h-4" /> : <X className="w-4 h-4" />}
                    </button>
                  ))}
              </div>
              {confirming && (
                <p className="text-xs text-surface-400 mt-1.5 ml-11">
                  {isMe
                    ? "You'll lose access to this board. Your tasks here will be unassigned."
                    : 'They lose access right away. Their tasks on this board will be unassigned.'}
                </p>
              )}
              {rowError?.userId === member.userId && (
                <p role="alert" className="text-xs text-red-400 mt-1.5 ml-11">
                  {rowError.message}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
