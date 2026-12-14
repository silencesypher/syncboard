import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import Navbar from '@/components/landing/Navbar';
import Hero from '@/components/landing/Hero';
import Features from '@/components/landing/Features';
import HowItWorks from '@/components/landing/HowItWorks';
import CallToAction from '@/components/landing/CallToAction';
import Footer from '@/components/landing/Footer';

// A server component: it reads the session on the server, then passes
// `isSignedIn` down so the buttons say "Go to dashboard" for logged-in users.
export default async function LandingPage() {
  const session = await getServerSession(authOptions);
  const isSignedIn = !!session;

  return (
    <div className="min-h-screen">
      <Navbar isSignedIn={isSignedIn} />
      <main>
        <Hero isSignedIn={isSignedIn} />
        <HowItWorks />
        <Features />
        <CallToAction isSignedIn={isSignedIn} />
      </main>
      <Footer />
    </div>
  );
}
