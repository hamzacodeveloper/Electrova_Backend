jest.mock('nodemailer', () => ({
  createTransport: jest.fn(() => ({ verify: jest.fn().mockResolvedValue(true) })),
}));

describe('Gmail email transporter', () => {
  const originalEmailUser = process.env.EMAIL_USER;
  const originalEmailPass = process.env.EMAIL_PASS;

  beforeEach(() => {
    jest.resetModules();
    process.env.EMAIL_USER = 'sender@example.com';
    process.env.EMAIL_PASS = 'test-app-password';
  });

  afterAll(() => {
    if (originalEmailUser === undefined) delete process.env.EMAIL_USER;
    else process.env.EMAIL_USER = originalEmailUser;

    if (originalEmailPass === undefined) delete process.env.EMAIL_PASS;
    else process.env.EMAIL_PASS = originalEmailPass;
  });

  test('creates and reuses a Gmail transporter with App Password authentication', () => {
    const nodemailer = require('nodemailer');
    const { getEmailTransporter } = require('./emailTransporter');

    const first = getEmailTransporter();
    const second = getEmailTransporter();

    expect(first).toBe(second);
    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        service: 'gmail',
        auth: {
          user: 'sender@example.com',
          pass: 'test-app-password',
        },
      })
    );
    expect(nodemailer.createTransport).toHaveBeenCalledTimes(1);
  });

  test('verifies SMTP connectivity through the configured transporter', async () => {
    const { verifyEmailTransporter } = require('./emailTransporter');

    await expect(verifyEmailTransporter()).resolves.toBeUndefined();
  });

  test('requires both email credentials before creating a transporter', () => {
    delete process.env.EMAIL_USER;
    const { getEmailTransporter } = require('./emailTransporter');

    expect(() => getEmailTransporter()).toThrow(
      'EMAIL_USER and EMAIL_PASS must be configured'
    );
  });
});
