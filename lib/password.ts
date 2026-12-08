import "server-only";
import bcrypt from "bcrypt";

const SALT_ROUNDS = 12;

export function hashPassword(plainText: string) {
  return bcrypt.hash(plainText, SALT_ROUNDS);
}

export function verifyPassword(plainText: string, passwordHash: string) {
  return bcrypt.compare(plainText, passwordHash);
}
