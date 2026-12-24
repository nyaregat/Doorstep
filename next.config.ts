import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  webpack(config, { isServer }) {
    if (process.platform === 'win32') {
      // FAT32 reports EISDIR when Webpack probes regular files with readlink.
      config.resolve.symlinks = false;
      if (isServer && Array.isArray(config.externals)) {
        config.externals = config.externals.map((external: unknown) =>
          typeof external === 'function'
            ? (
                context: string,
                request: string,
                dependencyType: string,
                contextInfo: object,
                getResolve: (options: Record<string, unknown>) => unknown,
              ) =>
                external(context, request, dependencyType, contextInfo, (options: Record<string, unknown>) =>
                  getResolve({ ...options, symlinks: false }),
                )
            : external,
        );
      }
    }
    return config;
  },
};

export default nextConfig;
