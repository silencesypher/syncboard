'use client';

import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import { sendJson } from '@/lib/sendJson';
import { useBoardStore } from '@/store/boardStore';
import type { BoardMemberWithUser, Priority, Task } from '@/types';

interface TaskModalProps {
  task: Task;
  columnTitle: string;
  members: BoardMemberWithUser[];
  boardId: string;
  onClose: () => void;
}

const priorityOptions = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'URGENT', label: 'Urgent' },
];

const MAX_LABELS = 10; // same limits as the API's Zod schema

export default function TaskModal({ task, columnTitle, members, boardId, onClose }: TaskModalProps) {
  const updateTask = useBoardStore((s) => s.updateTask);
  const removeTask = useBoardStore((s) => s.removeTask);

  // A "draft" copy of the task. Nothing changes on the board until you press Save.
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [assigneeId, setAssigneeId] = useState(task.assigneeId ?? '');
  const [dueDate, setDueDate] = useState(task.dueDate?.slice(0, 10) ?? ''); // <input type="date"> wants "YYYY-MM-DD"
  const [labels, setLabels] = useState<string[]>(task.labels);
  const [labelInput, setLabelInput] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const addLabel = () => {
    const label = labelInput.trim();
    if (!label || labels.includes(label) || labels.length >= MAX_LABELS) return;
    setLabels([...labels, label]);
    setLabelInput('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Title is required');
      return;
    }
    setIsSaving(true);
    setError('');

    const result = await sendJson<Task>(`/api/boards/${boardId}/tasks/${task.id}`, 'PUT', {
      title,
      description: description.trim() || null, // empty box = clear the description
      priority,
      assigneeId: assigneeId || null,
      dueDate: dueDate || null,
      labels,
    });
    setIsSaving(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }
    updateTask(result.data); // the server's version, e.g. with the assignee's name filled in
    onClose();
  };

  const handleDelete = async () => {
    setIsSaving(true);
    const result = await sendJson(`/api/boards/${boardId}/tasks/${task.id}`, 'DELETE');
    setIsSaving(false);

    if (!result.ok) {
      setError(result.error);
      setConfirmingDelete(false);
      return;
    }
    removeTask(task.id);
    onClose();
  };

  return (
    <Modal onClose={onClose}>
      <form onSubmit={handleSave} className="space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold">Edit task</h2>
            <p className="text-sm text-surface-400 mt-0.5">in {columnTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded-lg hover:bg-surface-700/50 text-surface-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div role="alert" className="bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <Input id="task-title" label="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />

        <div className="space-y-1.5">
          <label htmlFor="task-description" className="block text-sm font-medium text-surface-300">
            Description
          </label>
          <textarea
            id="task-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add more detail..."
            rows={4}
            maxLength={2000}
            className="w-full bg-surface-800/50 border border-surface-700/50 rounded-xl px-4 py-3 text-sm resize-none placeholder:text-surface-600 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Select
            id="task-priority"
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as Priority)}
            options={priorityOptions}
          />
          <Select
            id="task-assignee"
            label="Assignee"
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
            options={[
              { value: '', label: 'Unassigned' },
              ...members.map((m) => ({ value: m.userId, label: m.user.name ?? m.user.email })),
            ]}
          />
          <Input
            id="task-due"
            type="date"
            label="Due date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="[color-scheme:dark]" // makes the browser's date picker dark too
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="task-label-input" className="block text-sm font-medium text-surface-300">
            Labels <span className="text-surface-500 font-normal">({labels.length}/{MAX_LABELS})</span>
          </label>
          {labels.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {labels.map((label) => (
                <li key={label} className="inline-flex items-center gap-1 text-xs pl-2 pr-1 py-1 rounded-md bg-brand-500/20 text-brand-300">
                  {label}
                  <button
                    type="button"
                    onClick={() => setLabels(labels.filter((l) => l !== label))}
                    aria-label={`Remove label ${label}`}
                    className="p-0.5 rounded hover:text-white hover:bg-brand-500/30"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <input
              id="task-label-input"
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault(); // Enter here adds a label instead of submitting the form
                  addLabel();
                }
              }}
              placeholder="e.g. bug, design"
              maxLength={30}
              disabled={labels.length >= MAX_LABELS}
              className="flex-1 bg-surface-800/50 border border-surface-700/50 rounded-xl px-4 py-2 text-sm placeholder:text-surface-600 focus:outline-none focus:ring-2 focus:ring-brand-500/40 disabled:opacity-50"
            />
            <Button type="button" variant="secondary" size="sm" onClick={addLabel} disabled={!labelInput.trim()}>
              Add
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-surface-700/50">
          {confirmingDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-red-400">Delete this task?</span>
              <Button type="button" variant="danger" size="sm" onClick={handleDelete} disabled={isSaving}>
                Delete
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmingDelete(false)}>
                Keep it
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirmingDelete(true)}
              className="gap-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </Button>
          )}
          <div className="flex gap-2 ml-auto">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save changes'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
