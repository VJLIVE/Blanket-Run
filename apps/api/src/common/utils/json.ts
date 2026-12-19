import { Prisma } from '@prisma/client';

/** Serialises a DTO or plain object into Prisma's JSON input type. */
export function toJsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
