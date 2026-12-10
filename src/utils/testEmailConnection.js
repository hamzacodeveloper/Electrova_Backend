require('dotenv').config();

const { verifyEmailTransporter } = require('../config/emailTransporter');

verifyEmailTransporter()
  .then(() => {
    console.log('Gmail SMTP authentication succeeded.');
  })
  .catch((error) => {
    console.error(
      'Gmail SMTP verification failed:',
      error.code || error.name || 'Unknown error'
    );
    process.exitCode = 1;
  });
