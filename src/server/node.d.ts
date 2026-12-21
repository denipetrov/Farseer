/**
 * The few Node APIs the server's own code uses (`compress.ts`), declared here: the app's
 * TypeScript project has no Node types on purpose, so browser code never sees Node's globals
 * (`process`, Node's `setTimeout`). Keep these in step with Node's when using more.
 */
declare module 'node:stream' {
  export class Readable {
    static fromWeb(stream: ReadableStream<Uint8Array>): Readable;
    static toWeb(stream: Readable): ReadableStream<Uint8Array>;
  }
  export class Duplex extends Readable {}
  export function pipeline(
    source: Readable,
    destination: Duplex,
    callback: (error?: Error | null) => void,
  ): Duplex;
}

declare module 'node:zlib' {
  import type { Duplex } from 'node:stream';
  export const constants: {
    BROTLI_OPERATION_FLUSH: number;
    BROTLI_PARAM_QUALITY: number;
    Z_SYNC_FLUSH: number;
  };
  export function createGzip(options?: { flush?: number; level?: number }): Duplex;
  export function createBrotliCompress(options?: {
    flush?: number;
    params?: Record<number, number>;
  }): Duplex;
}
