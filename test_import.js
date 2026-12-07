try {
  require('./src/controllers/authController');
  console.log('authController OK');
} catch(e) {
  console.log('ERROR:', e.message);
}