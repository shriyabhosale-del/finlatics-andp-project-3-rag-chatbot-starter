const CredentialsProvider = require('next-auth/providers/credentials').default;
const bcrypt = require('bcryptjs');
const db = require('./db');

const authOptions = {
  providers: [CredentialsProvider({
    name: 'Email and password',
    credentials: { email: { label: 'Email', type: 'email' }, password: { label: 'Password', type: 'password' } },
    async authorize(credentials) {
      const email = String(credentials?.email || '').trim().toLowerCase();
      const password = String(credentials?.password || '');
      if (!email || password.length < 8) return null;

      const result = await db.query(
        'SELECT id,email,name,password_hash,email_verified_at FROM users WHERE email=$1',
        [email]
      );
      const user = result.rows[0];
      if (!user?.password_hash) return null;

      const validPassword = await bcrypt.compare(password, user.password_hash);
      if (!validPassword) return null;

      return { id: user.id, email: user.email, name: user.name || email.split('@')[0] };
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
