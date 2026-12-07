require('dotenv').config();

const env = process.env;

// Validate required environment variables
const requiredEnvs = ['MONGODB_URI', 'JWT_SECRET', 'JWT_EXPIRES_IN', 'FRONTEND_ORIGIN'];
const missingEnvs = requiredEnvs.filter((key) => !env[key]);

if (missingEnvs.length > 0) {
  console.error(`⚠️  Missing required environment variables: ${missingEnvs.join(', ')}`);
  console.error('⚠️  Create .env file from .env.example');
  process.exit(1);
}

// Optional with defaults
const PORT = parseInt(env.PORT, 10) || 4000;
const NODE_ENV = env.NODE_ENV || 'development';
const DEFAULT_CURRENCY = env.DEFAULT_CURRENCY || 'PKR';
const SUPPORTED_CURRENCIES = (env.SUPPORTED_CURRENCIES || 'PKR,USD').split(',');
const USD_TO_PKR_RATE = parseFloat(env.USD_TO_PKR_RATE) || 280;

module.exports = { env, PORT, NODE_ENV, DEFAULT_CURRENCY, SUPPORTED_CURRENCIES, USD_TO_PKR_RATE };