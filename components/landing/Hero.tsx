import Link from 'next/link';
import { ArrowRight, Zap } from 'lucide-react';
import FadeIn from './FadeIn';
import KanbanPreview from './KanbanPreview';

export default function Hero({ isSignedIn }: { isSignedIn: boolean }) {
  return (
    <section className="pt-32 pb-20 px-6">
      <div className="max-w-7xl mx-auto text-center">
        <FadeIn onScroll={false}>
          <div className="inline-flex items-center gap-2 bg-brand-500/10 border border-brand-500/20 rounded-full px-4 py-1.5 mb-6">
            <Zap className="w-3.5 h-3.5 text-brand-400" />
            <span className="text-sm text-brand-300">Real-time collaboration, reimagined</span>
          </div>

          <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6">
            Build together, <span className="gradient-text">in real-time</span>
          </h1>

          <p className="text-lg md:text-xl text-surface-400 max-w-2xl mx-auto mb-10 text-balance">
            The collaborative workspace where teams plan, track, and ship projects with live cursors,
            Kanban boards, and instant team chat.
          </p>

          <div className="flex items-center justify-center gap-4">
            <Link
              href={isSignedIn ? '/dashboard' : '/auth/signup'}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-brand-600 to-cyan-600 hover:from-brand-500 hover:to-cyan-500 text-white px-6 py-3 rounded-xl font-medium transition-all duration-300 shadow-lg shadow-brand-500/25 hover:shadow-brand-500/40"
            >
              {isSignedIn ? 'Open your boards' : 'Start for free'} <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#features"
              className="inline-flex items-center gap-2 glass-card px-6 py-3 rounded-xl text-surface-300 hover:text-white transition-all duration-300"
            >
              Learn more
            </a>
          </div>
        </FadeIn>

        <div className="mt-20">
          <KanbanPreview />
        </div>
      </div>
    </section>
  );
}
