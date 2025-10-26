#!/usr/bin/env node

export { webToEpub } from './web-to-epub.js';
export type { WebToEpubOptions, WebToEpubResult } from './types.js';

import { cli } from './cli.js';

if (import.meta.url === `file://${process.argv[1]}`) {
  cli();
}
