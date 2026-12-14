import Link from 'next/link';
import Logo from './Logo';

// Receives `isSignedIn` from the page (which reads the session on the server)
export default function Navbar({ isSignedIn }: { isSignedIn: boolean }) {
  return (
    <nav className="fixed top-0 inset-x-0 z-50 bg-surface-950/80 backdrop-blur-xl border-b border-surface-800/50">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link href="/">
          <Logo />
        </Link>

        <div className="hidden md:flex items-center gap-8">
          <a href="#features" className="text-sm text-surface-400 hover:text-white transition-colors">
            Features
          </a>
          <a href="#how-it-works" className="text-sm text-surface-400 hover:text-white transition-colors">
            How it works
          </a>
        </div>

        <div className="flex items-center gap-1 sm:gap-3 whitespace-nowrap">
          {isSignedIn ? (
            <Link
              href="/dashboard"
              className="text-sm bg-brand-600 hover:bg-brand-500 text-white px-3 sm:px-4 py-2 rounded-lg transition-colors font-medium"
            >
              Go to dashboard
            </Link>
          ) : (
            <>
              <Link href="/auth/signin" className="text-sm text-surface-300 hover:text-white transition-colors px-3 sm:px-4 py-2">
                Sign in
              </Link>
              <Link
                href="/auth/signup"
                className="text-sm bg-brand-600 hover:bg-brand-500 text-white px-3 sm:px-4 py-2 rounded-lg transition-colors font-medium"
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
