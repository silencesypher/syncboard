import { Zap } from 'lucide-react';

interface AuthLayoutProps {
  heading: string;
  tagline: string;
  children: React.ReactNode;
}

// Shared two-panel layout for the sign-in and sign-up pages:
// a brand panel on the left (large screens only) and the form on the right.
export default function AuthLayout({ heading, tagline, children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-surface-900 to-surface-950 relative overflow-hidden items-center justify-center p-12">
        <div className="absolute -top-40 -left-40 w-80 h-80 bg-brand-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl" />
        <div className="relative text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-500 to-cyan-500 flex items-center justify-center mx-auto mb-8">
            <Zap className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-3xl font-bold mb-4">{heading}</h2>
          <p className="text-surface-400 leading-relaxed">{tagline}</p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          {/* Small logo, shown only when the left panel is hidden */}
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-cyan-500 flex items-center justify-center">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-bold">SyncBoard</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
