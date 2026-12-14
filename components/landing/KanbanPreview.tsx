'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { MousePointer2 } from 'lucide-react';

// Fake board data, only for the picture on the landing page
const columns = [
  {
    title: 'To Do',
    dot: 'bg-surface-600',
    tasks: [
      { title: 'Design system setup', border: 'border-l-orange-400' },
      { title: 'API documentation', border: 'border-l-yellow-400' },
    ],
  },
  {
    title: 'In Progress',
    dot: 'bg-brand-600',
    tasks: [
      { title: 'User authentication', border: 'border-l-red-400' },
      { title: 'WebSocket integration', border: 'border-l-orange-400' },
      { title: 'Board permissions', border: 'border-l-yellow-400' },
    ],
  },
  {
    title: 'Done',
    dot: 'bg-emerald-600',
    tasks: [
      { title: 'Database schema', border: 'border-l-green-400' },
      { title: 'Project scaffolding', border: 'border-l-green-400' },
    ],
  },
];

export default function KanbanPreview() {
  // Respect the operating system's "reduce motion" accessibility setting
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: 0.3 }}
      className="relative mx-auto max-w-4xl"
      aria-hidden="true" // decorative picture: screen readers skip it
    >
      {/* Soft coloured glow behind the card */}
      <div className="absolute -inset-4 bg-gradient-to-r from-brand-500/20 via-cyan-500/20 to-teal-500/20 rounded-2xl blur-xl" />

      {/* overflow-hidden: the moving cursor must never stick out of the card (it would cause sideways scrolling on phones) */}
      <div className="relative glass-card p-6 rounded-2xl text-left overflow-hidden">
        {/* Fake window bar */}
        <div className="flex items-center gap-2 mb-4 pb-4 border-b border-surface-700/50">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500/80" />
            <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
            <div className="w-3 h-3 rounded-full bg-green-500/80" />
          </div>
          <span className="text-sm text-surface-400 ml-2">SyncBoard — Sprint 24</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
          {columns.map((col, i) => (
            <motion.div
              key={col.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.5 + i * 0.15 }} // columns appear one after another
              // The third column is hidden on small screens to keep the cards readable
              className={i === 2 ? 'hidden sm:block space-y-3' : 'space-y-3'}
            >
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${col.dot}`} />
                <span className="text-sm font-medium text-surface-300">{col.title}</span>
                <span className="text-xs text-surface-500 ml-auto">{col.tasks.length}</span>
              </div>
              <div className="space-y-2">
                {col.tasks.map((task, j) => (
                  <motion.div
                    key={task.title}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3, delay: 0.7 + i * 0.15 + j * 0.1 }}
                    className={`bg-surface-800/60 border-l-2 ${task.border} rounded-lg p-3`}
                  >
                    <p className="text-surface-200 font-medium text-xs break-words">{task.title}</p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>

        {/* A pretend teammate's cursor gliding over the board (keyframes: arrays of positions) */}
        {!reduceMotion && (
          <motion.div
            className="absolute top-0 left-0 pointer-events-none flex items-start"
            initial={{ x: 200, y: 100, opacity: 0 }}
            animate={{
              x: [200, 350, 400, 300, 200],
              y: [100, 150, 200, 180, 100],
              opacity: [0, 1, 1, 1, 0],
            }}
            transition={{ duration: 5, repeat: Infinity, repeatDelay: 2 }}
          >
            <MousePointer2 className="w-4 h-4 text-cyan-400 fill-cyan-400" />
            <span className="mt-3 px-2 py-0.5 bg-cyan-500 rounded text-[10px] font-medium whitespace-nowrap">
              Sarah
            </span>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
