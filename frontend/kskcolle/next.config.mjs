import bundleAnalyzer from '@next/bundle-analyzer';
import { DEVICE_SIZES, IMAGE_SIZES } from './lib/afbeeldingBreedtes.mjs';

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    optimizePackageImports: ['lucide-react', '@radix-ui/react-icons', 'react-icons'],
  },
  serverExternalPackages: ['@prisma/client'],
  // Next 16: dev draait op Turbopack; webpack-config blijft voor production build
  turbopack: {},

  // Bundle optimization (production build via webpack)
  webpack: (config, { dev, isServer }) => {
    if (!dev && !isServer) {
      // Tree shaking optimization
      config.optimization.usedExports = true;
      config.optimization.sideEffects = false;
      
      // Split chunks for better caching
      config.optimization.splitChunks = {
        chunks: 'all',
        cacheGroups: {
          vendor: {
            test: /[\\/]node_modules[\\/]/,
            name: 'vendors',
            chunks: 'all',
            priority: 10,
          },
          common: {
            name: 'common',
            minChunks: 2,
            chunks: 'all',
            priority: 5,
            reuseExistingChunk: true,
          },
        },
      };
    }
    return config;
  },
  
  // Foto's worden tijdens de build verkleind, niet door de server (zie lib/imageLoader.ts)
  images: {
    loader: 'custom',
    loaderFile: './lib/imageLoader.ts',
    deviceSizes: DEVICE_SIZES,
    imageSizes: IMAGE_SIZES,
  },

  // Compression
  compress: true,
  
  // Het mobiele menu linkte een tijd naar "-2026"-adressen die niet bestaan;
  // gedeelde of opgeslagen links blijven zo werken.
  async redirects() {
    return [
      { source: '/youth/info-ovjk-2026', destination: '/youth/info-ovjk-2025', permanent: false },
      { source: '/youth/sponsoring-ovjk-2026', destination: '/youth/sponsoring-ovjk-2025', permanent: false },
    ];
  },

  // Headers for better caching (niet op /_next/static in dev — breekt anders HMR)
  async headers() {
    const isProd = process.env.NODE_ENV === 'production';
    return [
      ...(isProd
        ? [
            {
              source: '/_next/static/(.*)',
              headers: [
                {
                  key: 'Cache-Control',
                  value: 'public, max-age=31536000, immutable',
                },
              ],
            },
          ]
        : []),
      {
        // Clubbladen komen live van Google Drive en kunnen nog wijzigen: die zetten hun eigen cache
        source: '/pdf/:path((?!clubbladen/).*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
          {
            key: 'X-Robots-Tag',
            value: 'noindex, noarchive',
          },
        ],
      },
      {
        source: '/images/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/api/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=300, s-maxage=300', // 5 minutes for API responses
          },
        ],
      },
      {
        // Pagina's: de browser bewaart ze, maar vraagt telkens na of er iets nieuws is
        // (ETag). Ongewijzigd = klein '304 Not Modified'-antwoord zonder de pagina opnieuw
        // te sturen; na een deploy krijg je meteen de nieuwe versie.
        // (Vroeger 1 uur cache: na een deploy zag je tot een uur lang nog de oude site.)
        source: '/((?!_next/static|images|pdf|api).*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache',
          },
        ],
      },
    ];
  },
};

export default withBundleAnalyzer(nextConfig);
