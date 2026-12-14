import { withAuth } from 'next-auth/middleware';

// Middleware runs BEFORE a page is rendered. withAuth checks for a valid
// login cookie; without one, the visitor is sent to the sign-in page, with
// ?callbackUrl=<the page they wanted> so we can bring them back afterwards.
export default withAuth({
  pages: {
    signIn: '/auth/signin',
  },
});

// Only these URLs are protected. Everything else (home, sign-in, sign-up, API) stays public.
export const config = {
  matcher: ['/dashboard/:path*', '/board/:path*'],
};
