import path from 'node:path';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Only for `bun run package`: a self-contained server folder. Normal dev/build/start are unaffected.
  ...(process.env.STANDALONE ? { output: 'standalone', outputFileTracingRoot: path.resolve(import.meta.dirname) } : {})
};
export default nextConfig;
