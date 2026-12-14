import Header from '@/components/Header';

// A layout wraps every page in its folder (here: /dashboard and anything under it).
// It stays mounted while you move between those pages, so the header doesn't re-render.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <Header />
      <main>{children}</main>
    </div>
  );
}
