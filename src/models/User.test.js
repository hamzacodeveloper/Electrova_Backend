const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('./User');

describe('password reset token generation', () => {
  test('stores only a SHA-256 token hash and expires after 30 minutes', () => {
    const user = new User({
      name: 'Test User',
      email: 'user@example.com',
      password: 'StrongPass1!',
    });

    const before = Date.now();
    const rawToken = user.getResetPasswordToken();
    const after = Date.now();

    expect(rawToken).toMatch(/^[a-f0-9]{64}$/);
    expect(user.passwordResetToken).toBe(
      crypto.createHash('sha256').update(rawToken).digest('hex')
    );
    expect(user.passwordResetToken).not.toBe(rawToken);
    expect(user.passwordResetExpires.getTime()).toBeGreaterThanOrEqual(
      before + 30 * 60 * 1000
    );
    expect(user.passwordResetExpires.getTime()).toBeLessThanOrEqual(
      after + 30 * 60 * 1000
    );
  });

  test('reset-style bcrypt hashes remain verifiable by the existing login comparator', async () => {
    const password = 'StrongPass1!';
    const hashedPassword = await bcrypt.hash(password, 12);

    expect(hashedPassword).not.toBe(password);
    await expect(bcrypt.compare(password, hashedPassword)).resolves.toBe(true);
    await expect(bcrypt.compare('WrongPass1!', hashedPassword)).resolves.toBe(false);
  });
});
