import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The envelope image embosses the couple's logo with sharp; make sure its native binaries ship with that function.
  outputFileTracingIncludes: {
    "/api/envelope/**": ["./node_modules/sharp/**/*", "./node_modules/@img/sharp-linux-x64/**/*", "./node_modules/@img/sharp-libvips-linux-x64/**/*", "./node_modules/@img/colour/**/*"],
  },
};

export default nextConfig;
