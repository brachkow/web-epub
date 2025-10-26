import { Readability } from '@mozilla/readability';
import { JSDOM } from 'jsdom';
import filenamify from 'filenamify';
import type { WebToEpubOptions, WebToEpubResult } from './types.js';
import { generateEpub } from './epub-generator.js';

export async function webToEpub(
  options: WebToEpubOptions,
): Promise<WebToEpubResult> {
  const { url, output } = options;

  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    throw new Error('URL must start with http:// or https://');
  }

  const response = await fetch(url);
  const html = await response.text();

  const document = new JSDOM(html, { url }).window.document;
  const reader = new Readability(document);
  const article = reader.parse();

  if (!article || !article.content) {
    throw new Error('Failed to parse article');
  }

  const title = article.title ?? 'untitled';
  const author = article.byline ?? 'unknown';

  const buffer = await generateEpub({
    title,
    author,
    content: article.content,
  });

  const sanitizedTitle = filenamify(title, { replacement: '-' });
  const filename = output || `${sanitizedTitle}.epub`;

  return {
    title,
    author,
    filename,
    buffer,
  };
}
