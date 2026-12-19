/* Generates docs/openapi.json from the compiled Nest application.
 * Run with: npm run openapi:export (builds first).
 */
const { NestFactory } = require('@nestjs/core');
const { SwaggerModule } = require('@nestjs/swagger');
const { mkdir, writeFile } = require('fs/promises');
const path = require('path');
const { AppModule } = require('../dist/app.module');
const { buildSwaggerConfig } = require('../dist/config/swagger');

async function main() {
  const app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix('api/v1');
  const document = SwaggerModule.createDocument(app, buildSwaggerConfig());
  const outputDirectory = path.resolve(__dirname, '../../../docs');
  await mkdir(outputDirectory, { recursive: true });
  const outputPath = path.join(outputDirectory, 'openapi.json');
  await writeFile(outputPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
  await app.close();
  console.log(`OpenAPI specification written to ${outputPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
