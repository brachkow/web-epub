import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import archiver from 'archiver';
import { JSDOM } from 'jsdom';
import mime from 'mime-types';

interface EpubOptions {
  title: string;
  author: string;
  content: string;
}

interface MediaFile {
  id: string;
  href: string;
  mediaType: string;
  data: Buffer;
}

export class EpubGenerator {
  private options: EpubOptions;
  private mediaFiles: MediaFile[] = [];
  private mediaCounter = 0;

  constructor(options: EpubOptions) {
    this.options = options;
  }

  async generate(): Promise<Buffer> {
    const processedContent = await this.processContent(this.options.content);

    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      const archive = archiver('zip', { zlib: { level: 9 } });

      archive.on('data', (chunk) => chunks.push(chunk));
      archive.on('end', () => resolve(Buffer.concat(chunks)));
      archive.on('error', reject);

      this.addMimetype(archive);
      this.addContainer(archive);
      this.addContent(archive, processedContent);
      this.addMediaFiles(archive);

      archive.finalize();
    });
  }

  private async processContent(html: string): Promise<string> {
    const dom = new JSDOM(html);
    const document = dom.window.document;

    const images = Array.from(document.querySelectorAll('img'));
    for (const img of images) {
      const src = img.getAttribute('src');
      if (src && (src.startsWith('http://') || src.startsWith('https://'))) {
        const mediaFile = await this.downloadImage(src);
        if (mediaFile) {
          img.setAttribute('src', `../${mediaFile.href}`);
        }
      }
    }

    const svgs = Array.from(document.querySelectorAll('svg'));
    for (const svg of svgs) {
      const images = Array.from(svg.querySelectorAll('image'));
      for (const img of images) {
        const href = img.getAttribute('href') || img.getAttribute('xlink:href');
        if (
          href &&
          (href.startsWith('http://') || href.startsWith('https://'))
        ) {
          const mediaFile = await this.downloadImage(href);
          if (mediaFile) {
            img.setAttribute('href', `../${mediaFile.href}`);
            img.setAttribute('xlink:href', `../${mediaFile.href}`);
          }
        }
      }
    }

    return document.body.innerHTML;
  }

  private async downloadImage(url: string): Promise<MediaFile | null> {
    try {
      const response = await fetch(url);
      if (!response.ok) return null;

      const buffer = Buffer.from(await response.arrayBuffer());
      const contentType = response.headers.get('content-type') || 'image/jpeg';
      const extension = mime.extension(contentType) || 'jpg';

      this.mediaCounter++;
      const id = `img${this.mediaCounter}`;
      const href = `images/${id}.${extension}`;

      const mediaFile: MediaFile = {
        id,
        href,
        mediaType: contentType,
        data: buffer,
      };

      this.mediaFiles.push(mediaFile);
      return mediaFile;
    } catch (error) {
      console.warn(`Failed to download image: ${url}`, error);
      return null;
    }
  }

  private addMimetype(archive: archiver.Archiver): void {
    archive.append('application/epub+zip', {
      name: 'mimetype',
      store: true,
    });
  }

  private addContainer(archive: archiver.Archiver): void {
    const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`;

    archive.append(containerXml, { name: 'META-INF/container.xml' });
  }

  private addContent(
    archive: archiver.Archiver,
    processedContent: string,
  ): void {
    const contentOpf = this.generateContentOpf();
    const contentXhtml = this.generateContentXhtml(processedContent);

    archive.append(contentOpf, { name: 'OEBPS/content.opf' });
    archive.append(contentXhtml, { name: 'OEBPS/content.xhtml' });
  }

  private generateContentOpf(): string {
    const now = new Date().toISOString();
    const { title, author } = this.options;

    const mediaManifest = this.mediaFiles
      .map(
        (file) =>
          `    <item id="${file.id}" href="${file.href}" media-type="${file.mediaType}"/>`,
      )
      .join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>${this.escapeXml(title)}</dc:title>
    <dc:creator>${this.escapeXml(author)}</dc:creator>
    <dc:language>en</dc:language>
    <dc:date>${now}</dc:date>
    <meta property="dcterms:modified">${now}</meta>
  </metadata>
  <manifest>
    <item id="content" href="content.xhtml" media-type="application/xhtml+xml"/>
${mediaManifest}
  </manifest>
  <spine>
    <itemref idref="content"/>
  </spine>
</package>`;
  }

  private generateContentXhtml(content: string): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head>
  <title>${this.escapeXml(this.options.title)}</title>
  <style>
    body {
      font-family: Georgia, serif;
      line-height: 1.6;
      margin: 1em;
    }
    img {
      max-width: 100%;
      height: auto;
    }
    svg {
      max-width: 100%;
      height: auto;
    }
  </style>
</head>
<body>
  <h1>${this.escapeXml(this.options.title)}</h1>
  ${content}
</body>
</html>`;
  }

  private addMediaFiles(archive: archiver.Archiver): void {
    for (const file of this.mediaFiles) {
      archive.append(file.data, { name: `OEBPS/${file.href}` });
    }
  }

  private escapeXml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}

export async function generateEpub(options: EpubOptions): Promise<Buffer> {
  const generator = new EpubGenerator(options);
  return generator.generate();
}
