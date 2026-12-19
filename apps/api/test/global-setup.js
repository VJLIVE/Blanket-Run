const { execSync } = require('child_process');
const path = require('path');

module.exports = async () => {
  const testDatabaseUrl =
    process.env.TEST_DATABASE_URL ||
    'postgresql://blanket:blanket@localhost:5433/blanket_run_test?schema=public';
  execSync('npx prisma migrate deploy', {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
    stdio: 'inherit',
  });
};
