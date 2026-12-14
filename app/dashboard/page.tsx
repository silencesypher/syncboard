'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { AnimatePresence, motion } from 'framer-motion';
import { Layers, Plus, Search } from 'lucide-react';
import BoardCard from '@/components/BoardCard';
import CreateBoardModal from '@/components/CreateBoardModal';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import type { Board } from '@/types';

// No "am I logged in?" check here: middleware.ts already guards /dashboard.
export default function DashboardPage() {
  const { data: session } = useSession();
  const [boards, setBoards] = useState<Board[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchBoards = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch('/api/boards');
      if (!res.ok) throw new Error();
      setBoards(await res.json());
    } catch {
      setError('Could not load your boards.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load the boards once, when the page first appears
  useEffect(() => {
    fetchBoards();
  }, [fetchBoards]);

  const handleBoardCreated = (newBoard: Board) => {
    setBoards((prev) => [newBoard, ...prev]); // newest first, without re-fetching
    setShowCreateModal(false);
  };

  // "Derived state": computed from boards + searchQuery on every render, never stored separately
  const query = searchQuery.trim().toLowerCase();
  const filteredBoards = boards.filter(
    (board) =>
      board.title.toLowerCase().includes(query) || board.description?.toLowerCase().includes(query)
  );

  const firstName = session?.user?.name?.split(' ')[0];

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold">Welcome back{firstName ? `, ${firstName}` : ''}</h1>
          <p className="text-surface-400 text-sm mt-1">Manage your boards and collaborate with your team</p>
        </div>
        <Button onClick={() => setShowCreateModal(true)} className="gap-2">
          <Plus className="w-4 h-4" />
          New board
        </Button>
      </div>

      {boards.length > 0 && (
        <div className="relative mb-8 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
          <input
            type="search"
            aria-label="Search boards"
            placeholder="Search boards..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-surface-900/50 border border-surface-700/50 rounded-xl pl-10 pr-4 py-2.5 text-sm placeholder:text-surface-600 focus:outline-none focus:ring-2 focus:ring-brand-500/40 transition-all"
          />
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Spinner size="lg" />
        </div>
      ) : error ? (
        <div className="text-center py-20">
          <p className="text-red-400 mb-4">{error}</p>
          <Button variant="secondary" onClick={fetchBoards}>
            Try again
          </Button>
        </div>
      ) : filteredBoards.length === 0 ? (
        <EmptyState
          isSearching={query.length > 0}
          onCreate={() => setShowCreateModal(true)}
          onClearSearch={() => setSearchQuery('')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBoards.map((board, i) => (
            <motion.div
              key={board.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: Math.min(i, 10) * 0.05 }}
            >
              <BoardCard board={board} />
            </motion.div>
          ))}
        </div>
      )}

      {/* AnimatePresence keeps the modal on screen long enough to play its `exit` animation */}
      <AnimatePresence>
        {showCreateModal && (
          <CreateBoardModal onClose={() => setShowCreateModal(false)} onCreated={handleBoardCreated} />
        )}
      </AnimatePresence>
    </div>
  );

}

// A separate component, defined OUTSIDE DashboardPage. (Defining it inside would make
// React see a brand-new component type on every render and rebuild it from scratch.)
function EmptyState({
  isSearching,
  onCreate,
  onClearSearch,
}: {
  isSearching: boolean;
  onCreate: () => void;
  onClearSearch: () => void;
}) {
  return (
    <div className="text-center py-20">
      <div className="w-16 h-16 rounded-2xl bg-surface-800/50 flex items-center justify-center mx-auto mb-4">
        <Layers className="w-8 h-8 text-surface-500" />
      </div>
      <h2 className="text-lg font-medium mb-2">{isSearching ? 'No boards found' : 'No boards yet'}</h2>
      <p className="text-surface-400 text-sm mb-6">
        {isSearching ? 'Try a different search.' : 'Create your first board to start collaborating.'}
      </p>
      {isSearching ? (
        <Button variant="secondary" onClick={onClearSearch}>
          Clear search
        </Button>
      ) : (
        <Button onClick={onCreate} className="gap-2">
          <Plus className="w-4 h-4" />
          Create board
        </Button>
      )}
    </div>
  );
}
