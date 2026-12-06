import { env } from './config/env';
import { createDatabase } from './database';
import { createApp } from './app';

const db = createDatabase(env.databasePath);
const app = createApp(db);
const server = app.listen(env.port, () => console.log(`Pulse API listening on http://localhost:${env.port}`));

const shutdown = () => server.close(() => { db.close(); process.exit(0); });
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
