export function sha256Hex(buffer: Buffer): string;
export function encryptBuffer(plainBuffer: Buffer, passphrase: string): Buffer;
export function decryptBuffer(encryptedBuffer: Buffer, passphrase: string): Buffer;
