import { writeFile } from 'node:fs/promises';
import { buildDirectory } from './directory.js';

const catalog = await buildDirectory();
await writeFile('catalog.json', JSON.stringify(catalog) + '\n');
