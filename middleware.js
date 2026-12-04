import { withAuth } from 'next-auth/middleware';

export default withAuth({
  pages: { signIn: '/login' },
  callbacks: {
    authorized: ({ token }) => Boolean(token)
  }
});

export const config = {
  matcher: [
    '/',
    '/documents/:path*',
    '/chat/:path*',
    '/api/conversations/:path*',
    '/api/documents/:path*',
    '/api/upload',
    '/api/text-document',
    '/api/process',
    '/api/chat'
  ]
};
