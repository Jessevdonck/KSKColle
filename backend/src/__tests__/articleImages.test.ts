import sharp from 'sharp';

const uploads: Buffer[] = [];
const destroyed: string[] = [];

jest.mock('../service/cloudinaryService', () => {
  const actual = jest.requireActual('../service/cloudinaryService');
  return {
    getArticleImagePublicId: actual.getArticleImagePublicId,
    uploadArticleImage: jest.fn(async (buffer: Buffer) => {
      uploads.push(buffer);
      return {
        public_id: `kskcolle/articles/foto${uploads.length}`,
        secure_url: `https://res.cloudinary.com/demo/image/upload/v1/kskcolle/articles/foto${uploads.length}.webp`,
        width: 1,
        height: 1,
      };
    }),
    deleteArticleImage: jest.fn(async (publicId: string) => {
      destroyed.push(publicId);
    }),
  };
});

jest.mock('cloudinary', () => ({ v2: { config: jest.fn(), uploader: {} } }));

import {
  deleteArticleImages,
  externalizeContentImages,
  externalizeImageUrls,
  withCloudinaryTransform,
} from '../service/articleImageService';

const pngDataUrl = async (width: number, height: number) => {
  const png = await sharp({ create: { width, height, channels: 3, background: '#336699' } }).png().toBuffer();
  return `data:image/png;base64,${png.toString('base64')}`;
};

beforeEach(() => {
  uploads.length = 0;
  destroyed.length = 0;
});

describe('externalizeImageUrls', () => {
  it('uploadt base64-foto’s verkleind als webp en laat gewone URL’s staan', async () => {
    const groot = await pngDataUrl(3000, 2000);
    const extern = 'https://example.com/foto.jpg';

    const result = await externalizeImageUrls([groot, extern]);

    expect(result[0]).toMatch(/^https:\/\/res\.cloudinary\.com\/.*\/kskcolle\/articles\/foto1\.webp$/);
    expect(result[1]).toBe(extern);
    expect(uploads).toHaveLength(1);
    const meta = await sharp(uploads[0]).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(1600);
    expect(meta.height).toBe(1067);
  });
});

describe('externalizeContentImages', () => {
  it('vervangt base64 in <img src> en uploadt dezelfde foto maar één keer', async () => {
    const foto = await pngDataUrl(10, 10);
    const html = `<p>a</p><img src="${foto}" alt="x"><img class="y" src='${foto}'>`;

    const result = await externalizeContentImages(html);

    expect(result).not.toContain('data:image');
    expect(result).toContain('src="https://res.cloudinary.com/demo/image/upload/v1/kskcolle/articles/foto1.webp" alt="x"');
    expect(result).toContain("src='https://res.cloudinary.com/demo/image/upload/v1/kskcolle/articles/foto1.webp'");
    expect(uploads).toHaveLength(1);
  });

  it('laat HTML zonder base64 ongemoeid', async () => {
    const html = '<p><img src="https://example.com/a.png"></p>';
    expect(await externalizeContentImages(html)).toBe(html);
    expect(uploads).toHaveLength(0);
  });
});

describe('deleteArticleImages', () => {
  it('verwijdert enkel eigen Cloudinary-artikelfoto’s', async () => {
    await deleteArticleImages([
      'https://res.cloudinary.com/demo/image/upload/v1/kskcolle/articles/abc.webp',
      'https://res.cloudinary.com/demo/image/upload/v1/kskcolle/avatars/avatar_1.jpg',
      'https://example.com/foto.jpg',
    ]);
    expect(destroyed).toEqual(['kskcolle/articles/abc']);
  });
});

describe('withCloudinaryTransform', () => {
  it('voegt de transformatie in bij Cloudinary-artikelfoto’s', () => {
    expect(withCloudinaryTransform('https://res.cloudinary.com/demo/image/upload/v1/kskcolle/articles/abc.webp', 'w_800'))
      .toBe('https://res.cloudinary.com/demo/image/upload/w_800/v1/kskcolle/articles/abc.webp');
    expect(withCloudinaryTransform('https://example.com/a.png', 'w_800')).toBe('https://example.com/a.png');
  });
});
