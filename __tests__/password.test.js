const bcrypt = require('bcryptjs');

test('hashes passwords with 10 salt rounds and verifies them', async () => {
  const password = 'SecurePassword123!';
  const hash = await bcrypt.hash(password, 10);
  expect(hash).not.toBe(password);
  expect(await bcrypt.compare(password, hash)).toBe(true);
  expect(await bcrypt.compare('WrongPassword123!', hash)).toBe(false);
});
