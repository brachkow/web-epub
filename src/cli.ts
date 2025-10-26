import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { webToEpub } from './web-to-epub.js';

function showHelp() {
  console.log(`
web-epub - Convert web articles to EPUB format

Usage:
  web-epub <url> [options]

Options:
  -o, --output <filename>  Output filename (default: <article-title>.epub)
  -h, --help               Show this help message

Examples:
  web-epub https://example.com/article
  web-epub https://example.com/article -o mybook.epub
`);
}

export async function cli() {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    options: {
      help: {
        type: 'boolean',
        short: 'h',
      },
      output: {
        type: 'string',
        short: 'o',
      },
    },
    allowPositionals: true,
  });

  if (values.help || positionals.length === 0) {
    showHelp();
    process.exit(positionals.length === 0 ? 1 : 0);
  }

  const url = positionals[0];

  if (!url) {
    console.error('Error: URL is required');
    showHelp();
    process.exit(1);
  }

  try {
    console.log(`Fetching: ${url}`);
    const result = await webToEpub({
      url,
      ...(values.output && { output: values.output }),
    });

    console.log(`Title: ${result.title}`);
    console.log(`Author: ${result.author}`);
    console.log('Generating EPUB...');

    fs.writeFileSync(result.filename, result.buffer);
    console.log(`✓ Saved to: ${path.resolve(result.filename)}`);
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
