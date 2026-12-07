module.exports = function (app) {
  const allowedOrigins = process.env.FRONTEND_ORIGIN || 'http://localhost:3000';

  app.use(
    cors({
      origin: allowedOrigins,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
      credentials: true,
      maxAge: 86400,
    })
  );

  // Handle preflight requests
  app.options('*', cors());
};