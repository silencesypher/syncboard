import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import FadeIn from './FadeIn';

export default function CallToAction({ isSignedIn }: { isSignedIn: boolean }) {
  return (
    <section className="py-24 px-6">
      <FadeIn className="max-w-3xl mx-auto text-center glass-card p-12 rounded-3xl relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-brand-500/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-cyan-500/20 rounded-full blur-3xl" />
        <div className="relative">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to sync your team?</h2>
          <p className="text-surface-400 mb-8 max-w-md mx-auto">
            Create a free account and set up your first board in under a minute.
          </p>
          <Link
            href={isSignedIn ? '/dashboard' : '/auth/signup'}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-brand-600 to-cyan-600 hover:from-brand-500 hover:to-cyan-500 text-white px-8 py-3.5 rounded-xl font-medium transition-all duration-300 shadow-lg shadow-brand-500/25"
          >
            {isSignedIn ? 'Go to your boards' : 'Get started free'} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </FadeIn>
    </section>
  );
}
