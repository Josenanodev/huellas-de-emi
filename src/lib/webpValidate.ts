/**
 * Validates that bytes are a real WebP container (RIFF....WEBP).
 * Used by the server; no image decoding or re-encoding.
 */

export function isRealWebpBuffer(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;

  const isRiff =
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46; // F

  const isWebp =
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50; // P

  return isRiff && isWebp;
}

export async function isRealWebpBlob(blob: Blob): Promise<boolean> {
  const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  return isRealWebpBuffer(header);
}
