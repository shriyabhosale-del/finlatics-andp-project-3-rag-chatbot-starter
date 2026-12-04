const { getServerSession } = require('next-auth/next');
const { authOptions } = require('./authOptions');

async function getAuthContext(req, res) {
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.email) throw new Error('UNAUTHORIZED');
  return { userId: session.user.id, email: session.user.email, name: session.user.name };
}

module.exports = { getAuthContext };
