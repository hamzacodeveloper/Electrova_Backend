const express = require('express');
const request = require('supertest');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const emailService = require('../utils/sendEmail');
const authRoutes = require('./authRoutes');

jest.mock('../utils/sendEmail', () => ({
  sendPasswordResetEmail: jest.fn(),
  sendPasswordChangedEmail: jest.fn(),
}));

const app = express();
app.use(express.json());
app.use((req, res, next) => {
  req.sessionId = req.get('x-session-id');
  next();
});
app.use('/api/v1/auth', authRoutes);
app.use((err, req, res, next) => {
  res.status(err.statusCode || 500).json({ message: err.message });
});

let sessionNumber = 0;
const sessionHeader = () => `password-reset-test-${sessionNumber++}`;
const token = 'a'.repeat(64);
const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
const passwordChangeSecret = 'password-change-test-secret';

function createUser() {
  return {
    _id: 'user-123',
    name: 'Test User',
    email: 'user@example.com',
    status: 'active',
    passwordResetToken: '',
    passwordResetExpires: null,
    getResetPasswordToken() {
      this.passwordResetToken = tokenHash;
      this.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
      return token;
    },
    save: jest.fn().mockResolvedValue(undefined),
  };
}

beforeEach(() => {
  process.env.FRONTEND_URL = 'https://store.example.com';
  process.env.JWT_SECRET = passwordChangeSecret;
  emailService.sendPasswordResetEmail.mockReset().mockResolvedValue({ delivered: true });
  emailService.sendPasswordChangedEmail.mockReset().mockResolvedValue({ delivered: true });
  jest.restoreAllMocks();
});

describe('password recovery API', () => {
  test('change-password verifies the current password and saves the new one', async () => {
    const account = {
      _id: 'user-123',
      status: 'active',
      comparePassword: jest
        .fn()
        .mockImplementation((candidate) =>
          Promise.resolve(candidate === 'CurrentPass1!')
        ),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const select = jest.fn().mockResolvedValue(account);
    jest
      .spyOn(User, 'findById')
      .mockResolvedValueOnce({ id: 'user-123', status: 'active' })
      .mockReturnValueOnce({ select });

    const response = await request(app)
      .put('/api/v1/auth/change-password')
      .set('x-session-id', sessionHeader())
      .set(
        'Authorization',
        `Bearer ${jwt.sign({ id: 'user-123' }, passwordChangeSecret)}`
      )
      .send({
        currentPassword: 'CurrentPass1!',
        newPassword: 'NewPassword2!',
        confirmPassword: 'NewPassword2!',
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(JSON.stringify(response.body)).not.toContain('NewPassword2!');
    expect(select).toHaveBeenCalledWith('+password');
    expect(account.comparePassword).toHaveBeenNthCalledWith(
      1,
      'CurrentPass1!'
    );
    expect(account.comparePassword).toHaveBeenNthCalledWith(
      2,
      'NewPassword2!'
    );
    expect(account.password).toBe('NewPassword2!');
    expect(account.save).toHaveBeenCalledTimes(1);
  });

  test('change-password rejects an incorrect current password without saving', async () => {
    const account = {
      status: 'active',
      comparePassword: jest.fn().mockResolvedValue(false),
      save: jest.fn(),
    };
    jest
      .spyOn(User, 'findById')
      .mockResolvedValueOnce({ id: 'user-123', status: 'active' })
      .mockReturnValueOnce({
        select: jest.fn().mockResolvedValue(account),
      });

    const response = await request(app)
      .put('/api/v1/auth/change-password')
      .set('x-session-id', sessionHeader())
      .set(
        'Authorization',
        `Bearer ${jwt.sign({ id: 'user-123' }, passwordChangeSecret)}`
      )
      .send({
        currentPassword: 'WrongPassword1!',
        newPassword: 'NewPassword2!',
        confirmPassword: 'NewPassword2!',
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/current password is incorrect/i);
    expect(account.save).not.toHaveBeenCalled();
  });

  test('change-password rejects mismatched and weak new passwords', async () => {
    jest
      .spyOn(User, 'findById')
      .mockResolvedValue({ id: 'user-123', status: 'active' });
    const authorization = `Bearer ${jwt.sign(
      { id: 'user-123' },
      passwordChangeSecret
    )}`;

    const mismatch = await request(app)
      .put('/api/v1/auth/change-password')
      .set('x-session-id', sessionHeader())
      .set('Authorization', authorization)
      .send({
        currentPassword: 'CurrentPass1!',
        newPassword: 'NewPassword2!',
        confirmPassword: 'DifferentPass3!',
      });
    const weak = await request(app)
      .put('/api/v1/auth/change-password')
      .set('x-session-id', sessionHeader())
      .set('Authorization', authorization)
      .send({
        currentPassword: 'CurrentPass1!',
        newPassword: 'weak',
        confirmPassword: 'weak',
      });

    expect(mismatch.status).toBe(400);
    expect(mismatch.body.message).toMatch(/do not match/i);
    expect(weak.status).toBe(400);
    expect(weak.body.message).toMatch(/8 characters/i);
  });

  test('change-password rejects reusing the current password', async () => {
    const account = {
      status: 'active',
      comparePassword: jest.fn().mockResolvedValue(true),
      save: jest.fn(),
    };
    jest
      .spyOn(User, 'findById')
      .mockResolvedValueOnce({ id: 'user-123', status: 'active' })
      .mockReturnValueOnce({
        select: jest.fn().mockResolvedValue(account),
      });

    const response = await request(app)
      .put('/api/v1/auth/change-password')
      .set('x-session-id', sessionHeader())
      .set(
        'Authorization',
        `Bearer ${jwt.sign({ id: 'user-123' }, passwordChangeSecret)}`
      )
      .send({
        currentPassword: 'CurrentPass1!',
        newPassword: 'CurrentPass1!',
        confirmPassword: 'CurrentPass1!',
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/different from your current password/i);
    expect(account.save).not.toHaveBeenCalled();
  });

  test('change-password rejects unauthenticated requests', async () => {
    const response = await request(app)
      .put('/api/v1/auth/change-password')
      .set('x-session-id', sessionHeader())
      .send({
        currentPassword: 'CurrentPass1!',
        newPassword: 'NewPassword2!',
        confirmPassword: 'NewPassword2!',
      });

    expect(response.status).toBe(401);
  });

  test('rejects malformed email addresses without looking up an account', async () => {
    const findOne = jest.spyOn(User, 'findOne');

    const response = await request(app)
      .post('/api/v1/auth/forgot-password')
      .set('x-session-id', sessionHeader())
      .send({ email: 'not-an-email' });

    expect(response.status).toBe(400);
    expect(findOne).not.toHaveBeenCalled();
    expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  test('forgot-password returns the same generic response and never exposes a reset link', async () => {
    const user = createUser();
    const findOne = jest.spyOn(User, 'findOne');

    findOne.mockResolvedValueOnce(user);
    const knownAccount = await request(app)
      .post('/api/v1/auth/forgot-password')
      .set('x-session-id', sessionHeader())
      .send({ email: 'USER@example.com' });

    findOne.mockResolvedValueOnce(null);
    const unknownAccount = await request(app)
      .post('/api/v1/auth/forgot-password')
      .set('x-session-id', sessionHeader())
      .send({ email: 'unknown@example.com' });

    expect(knownAccount.status).toBe(200);
    expect(unknownAccount.status).toBe(200);
    expect(knownAccount.body).toEqual(unknownAccount.body);
    expect(knownAccount.body.data).toBeUndefined();
    expect(user.passwordResetToken).toBe(tokenHash);
    expect(emailService.sendPasswordResetEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: user.email,
        resetUrl: `https://store.example.com/reset-password?token=${token}`,
        expiresInMinutes: 30,
      })
    );
    expect(emailService.sendPasswordResetEmail).toHaveBeenCalledTimes(1);
  });

  test('forgot-password clears a token when mail delivery fails without changing the response', async () => {
    const user = createUser();
    const findOne = jest.spyOn(User, 'findOne').mockResolvedValue(user);
    const updateOne = jest.spyOn(User, 'updateOne').mockResolvedValue({ modifiedCount: 1 });
    emailService.sendPasswordResetEmail.mockResolvedValueOnce({
      delivered: false,
      reason: 'send-failed',
    });

    const response = await request(app)
      .post('/api/v1/auth/forgot-password')
      .set('x-session-id', sessionHeader())
      .send({ email: user.email });

    expect(response.status).toBe(200);
    expect(response.body.data).toBeUndefined();
    expect(updateOne).toHaveBeenCalledWith(
      { _id: user._id, passwordResetToken: tokenHash },
      { $unset: { passwordResetToken: 1, passwordResetExpires: 1 } }
    );
    expect(findOne).toHaveBeenCalledTimes(1);
  });

  test('validation checks the hashed token and rejects invalid or expired links', async () => {
    const findOne = jest.spyOn(User, 'findOne');
    findOne.mockResolvedValueOnce({
      passwordResetExpires: new Date(Date.now() + 60_000),
    });

    const valid = await request(app)
      .post('/api/v1/auth/reset-password/validate')
      .set('x-session-id', sessionHeader())
      .send({ token });

    expect(valid.status).toBe(200);
    expect(findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        passwordResetToken: tokenHash,
        passwordResetExpires: { $gt: expect.any(Number) },
        status: 'active',
      })
    );

    findOne.mockResolvedValue(null);
    const expired = await request(app)
      .post('/api/v1/auth/reset-password/validate')
      .set('x-session-id', sessionHeader())
      .send({ token: 'b'.repeat(64) });
    expect(expired.status).toBe(400);

    const malformed = await request(app)
      .post('/api/v1/auth/reset-password/validate')
      .set('x-session-id', sessionHeader())
      .send({ token: 'not-a-token' });
    expect(malformed.status).toBe(400);
  });

  test('reset hashes the new password and atomically consumes the token once', async () => {
    const user = createUser();
    const updatedUser = { _id: user._id, email: user.email, name: user.name };
    const findOne = jest.spyOn(User, 'findOne').mockResolvedValue(user);
    const update = jest
      .spyOn(User, 'findOneAndUpdate')
      .mockResolvedValueOnce(updatedUser);
    const hash = jest.spyOn(bcrypt, 'hash').mockResolvedValue('bcrypt-hash');

    const changed = await request(app)
      .put('/api/v1/auth/reset-password')
      .set('x-session-id', sessionHeader())
      .send({
        token,
        password: 'StrongPass1!',
        confirmPassword: 'StrongPass1!',
      });

    expect(changed.status).toBe(200);
    expect(hash).toHaveBeenCalledWith('StrongPass1!', 12);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: user._id,
        passwordResetToken: tokenHash,
        passwordResetExpires: { $gt: expect.any(Number) },
        status: 'active',
      }),
      {
        $set: { password: 'bcrypt-hash' },
        $unset: { passwordResetToken: 1, passwordResetExpires: 1 },
      },
      { new: true, runValidators: true }
    );
    expect(emailService.sendPasswordChangedEmail).toHaveBeenCalledWith({
      to: user.email,
      name: user.name,
    });
    expect(changed.headers['set-cookie']).toEqual(
      expect.arrayContaining([expect.stringContaining('token=none')])
    );

    findOne.mockResolvedValueOnce(null);
    const reused = await request(app)
      .put('/api/v1/auth/reset-password')
      .set('x-session-id', sessionHeader())
      .send({
        token,
        password: 'StrongPass1!',
        confirmPassword: 'StrongPass1!',
      });
    expect(reused.status).toBe(400);
    expect(update).toHaveBeenCalledTimes(1);
  });

  test('reset rejects mismatched and weak passwords before updating the account', async () => {
    const user = createUser();
    jest.spyOn(User, 'findOne').mockResolvedValue(user);
    const update = jest.spyOn(User, 'findOneAndUpdate');

    const mismatch = await request(app)
      .put('/api/v1/auth/reset-password')
      .set('x-session-id', sessionHeader())
      .send({ token, password: 'StrongPass1!', confirmPassword: 'OtherPass1!' });
    const weak = await request(app)
      .put('/api/v1/auth/reset-password')
      .set('x-session-id', sessionHeader())
      .send({ token, password: 'weakpass', confirmPassword: 'weakpass' });

    expect(mismatch.status).toBe(400);
    expect(mismatch.body.message).toMatch(/match/i);
    expect(weak.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  test('reset rejects a token that expires between lookup and atomic consumption', async () => {
    const user = createUser();
    jest.spyOn(User, 'findOne').mockResolvedValue(user);
    jest.spyOn(User, 'findOneAndUpdate').mockResolvedValue(null);
    jest.spyOn(bcrypt, 'hash').mockResolvedValue('bcrypt-hash');

    const response = await request(app)
      .put('/api/v1/auth/reset-password')
      .set('x-session-id', sessionHeader())
      .send({
        token,
        password: 'StrongPass1!',
        confirmPassword: 'StrongPass1!',
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/invalid or expired/i);
    expect(emailService.sendPasswordChangedEmail).not.toHaveBeenCalled();
  });

  test('forgot-password is rate limited', async () => {
    jest.spyOn(User, 'findOne').mockResolvedValue(null);
    const sessionId = sessionHeader();
    const responses = [];

    for (let index = 0; index < 6; index += 1) {
      responses.push(
        await request(app)
          .post('/api/v1/auth/forgot-password')
          .set('x-session-id', sessionId)
          .send({ email: 'user@example.com' })
      );
    }

    expect(responses.slice(0, 5).every((response) => response.status === 200)).toBe(true);
    expect(responses[5].status).toBe(429);
  });
});
