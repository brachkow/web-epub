import { Readability } from '@mozilla/readability';
import { JSDOM } from 'jsdom';
import epub from 'epub-gen-memory';
import fs from 'fs';

async function main() {
  const URL = 'https://www.brachkow.com/notes/sublime-text/';

  const response = await fetch(URL);
  const html = await response.text();

  const document = new JSDOM(html, { url: URL }).window.document;

  const reader = new Readability(document);

  const article = reader.parse();

  if (!article || !article.content) {
    throw new Error('Failed to parse article');
  }

  const file = await epub(
    {
      title: article.title ?? 'untitled',
      author: article.byline ?? 'unknown',
    },
    [{ content: article.content }],
  );

  fs.writeFileSync(`${article.title}.epub`, file);
}

main();
