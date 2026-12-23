
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = dirname(currentFile);

config({ path: '.env' });

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 5433),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,

  entities: [join(currentDirectory, '../**/*.entity{.ts,.js}')],

  migrations: [join(currentDirectory, 'migrations/*{.ts,.js}')],

  synchronize: false,
  migrationsRun: false,
  logging: process.env.NODE_ENV === 'development',
});

