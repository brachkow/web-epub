import { Buffer } from 'node:buffer';

export interface WebToEpubOptions {
  url: string;
  output?: string;
}

export interface WebToEpubResult {
  title: string;
  author: string;
  filename: string;
  buffer: Buffer;
}
