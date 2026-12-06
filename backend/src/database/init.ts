import { env } from '../config/env';
import { createDatabase } from './index';

const db = createDatabase(env.databasePath);
db.close();
console.log(`Pulse database initialized at ${env.databasePath}`);
