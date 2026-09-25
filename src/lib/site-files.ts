import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Whether a file exists in public/, checked at build time. */
export const publicFileExists = (path: string) => existsSync(join(process.cwd(), 'public', path));
