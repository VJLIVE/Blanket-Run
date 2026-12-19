process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://blanket:blanket@localhost:5433/blanket_run_test?schema=public';
process.env.JWT_ACCESS_SECRET ??= 'test-only-access-secret-at-least-32-characters';
process.env.ACCESS_TOKEN_TTL_MINUTES ??= '15';
process.env.REFRESH_TOKEN_TTL_DAYS ??= '7';
process.env.COOKIE_SECURE = 'false';
process.env.STORAGE_DRIVER = 'local';
process.env.UPLOAD_DIR = './test/.tmp/uploads';
process.env.LOG_LEVEL = 'silent';
process.env.PUBLIC_API_URL ??= 'http://localhost:4000';
process.env.CORS_ORIGIN ??= 'http://localhost:3000';
