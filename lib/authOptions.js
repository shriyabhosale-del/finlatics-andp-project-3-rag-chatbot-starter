const CredentialsProvider = require('next-auth/providers/credentials').default;
const db = require('./db');

const authOptions = {
  providers: [CredentialsProvider({
    name: 'Email and password',
    credentials: { email: { label: 'Email', type: 'email' }, password: { label: 'Password', type: 'password' } },
    async authorize(credentials) {
      const email = process.env.DEMO_USER_EMAIL || 'demo@example.com';
      const password = process.env.DEMO_USER_PASSWORD;
      if (!password || credentials?.email !== email || credentials?.password !== password) return null;
      const id = `user:${email}`;
      await db.query('INSERT INTO users(id,email,name) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET email=EXCLUDED.email', [id, email, 'Demo User']);
      return { id, email, name: 'Demo User' };
    }
  })],
  session: { strategy: 'jwt', maxAge: 60 * 60 * 8 },
  callbacks: {
    async jwt({ token, user }) { if (user) token.userId = user.id; return token; },
    async session({ session, token }) { if (session.user) session.user.id = token.userId; return session; }
  },
  secret: process.env.NEXTAUTH_SECRET,
  trustHost: true,
  debug: false,
  pages: { signIn: '/login' }
};

module.exports = { authOptions };
