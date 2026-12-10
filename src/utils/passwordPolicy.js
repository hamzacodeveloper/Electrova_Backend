// Shared password strength rules for password reset.
// Keep in sync with the frontend checklist in ResetPasswordForm.jsx.

const PASSWORD_RULES = [
  {
    key: 'length',
    test: (value) => value.length >= 8,
    message: 'Password must be at least 8 characters',
  },
  {
    key: 'lowercase',
    test: (value) => /[a-z]/.test(value),
    message: 'Password must include a lowercase letter',
  },
  {
    key: 'uppercase',
    test: (value) => /[A-Z]/.test(value),
    message: 'Password must include an uppercase letter',
  },
  {
    key: 'number',
    test: (value) => /[0-9]/.test(value),
    message: 'Password must include a number',
  },
  {
    key: 'special',
    test: (value) => /[^A-Za-z0-9]/.test(value),
    message: 'Password must include a special character',
  },
];

function validatePasswordStrength(password) {
  if (typeof password !== 'string' || !password) {
    return { valid: false, message: 'Please provide a password' };
  }

  for (const rule of PASSWORD_RULES) {
    if (!rule.test(password)) {
      return { valid: false, message: rule.message };
    }
  }

  return { valid: true, message: '' };
}

module.exports = { PASSWORD_RULES, validatePasswordStrength };
