'use client';

import { useState } from 'react';
import { Kanban, LayoutTemplate, ListTodo, X } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { BOARD_TEMPLATES, type BoardTemplate } from '@/lib/boardTemplates';
import { cn } from '@/lib/utils';
import type { Board } from '@/types';

interface CreateBoardModalProps {
  onClose: () => void;
  onCreated: (board: Board) => void;
}

const templateIcons: Record<BoardTemplate, typeof Kanban> = {
  blank: LayoutTemplate,
  kanban: Kanban,
  sprint: ListTodo,
};

export default function CreateBoardModal({ onClose, onCreated }: CreateBoardModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState<BoardTemplate>('kanban');
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState('');

  // A real <form> with onSubmit, so pressing Enter in the title field also creates the board
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsCreating(true);
    setError('');

    try {
      const res = await fetch('/api/boards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description: description.trim() || undefined, // don't send an empty string
          template,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to create board');
        return;
      }
      onCreated(data);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsCreating(false); // runs after success AND failure
    }
  };

  return (
    <Modal onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Create new board</h2>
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

        <Input
          id="board-title"
          label="Board title"
          placeholder="e.g. Sprint 24, Product roadmap"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={100}
          autoFocus
        />

        <div className="space-y-1.5">
          <label htmlFor="board-description" className="block text-sm font-medium text-surface-300">
            Description <span className="text-surface-500">(optional)</span>
          </label>
          <textarea
            id="board-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What's this board about?"
            rows={3}
            maxLength={500}
            className="w-full bg-surface-800/50 border border-surface-700/50 rounded-xl px-4 py-2.5 text-sm resize-none placeholder:text-surface-600 focus:outline-none focus:ring-2 focus:ring-brand-500/40 transition-all"
          />
        </div>

        {/* A group of choices where exactly one is selected = a radio group */}
        <fieldset>
          <legend className="block text-sm font-medium text-surface-300 mb-3">Template</legend>
          <div className="grid grid-cols-3 gap-3">
            {(Object.keys(BOARD_TEMPLATES) as BoardTemplate[]).map((id) => {
              const Icon = templateIcons[id];
              const selected = template === id;
              return (
                <label
                  key={id}
                  className={cn(
                    'flex flex-col items-center gap-2 p-4 rounded-xl border cursor-pointer text-center transition-all duration-200',
                    'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500/40',
                    selected
                      ? 'border-brand-500/50 bg-brand-500/10'
                      : 'border-surface-700/40 hover:border-surface-600/60 hover:bg-surface-800/30'
                  )}
                >
                  <input
                    type="radio"
                    name="template"
                    value={id}
                    checked={selected}
                    onChange={() => setTemplate(id)}
                    className="sr-only" // visually hidden, but still works with keyboard and screen readers
                  />
                  <Icon className={cn('w-6 h-6', selected ? 'text-brand-400' : 'text-surface-400')} />
                  <span className="text-xs font-medium">{BOARD_TEMPLATES[id].name}</span>
                </label>
              );
            })}
          </div>
          <p className="text-xs text-surface-500 mt-2">
            {BOARD_TEMPLATES[template].columns.length > 0
              ? `Starts with: ${BOARD_TEMPLATES[template].columns.join(' → ')}`
              : 'Starts with no columns — add your own.'}
          </p>
        </fieldset>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isCreating || !title.trim()}>
            {isCreating ? 'Creating…' : 'Create board'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
