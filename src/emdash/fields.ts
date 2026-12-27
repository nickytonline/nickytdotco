import { isObject, isString } from "../utils/type-guards.ts";

export interface PortableTextBlock {
  _type: string;
  _key?: string;
  style?: string;
  children?: Array<{ text?: string }>;
}

export function asString<Value>(value: Value): string | undefined {
  return isString(value) && value.length > 0 ? value : undefined;
}

function isPortableTextBlock(value: unknown): value is PortableTextBlock {
  if (!isObject(value)) return false;

  const type = Object.entries(value).find(([key]) => key === "_type")?.[1];

  return isString(type);
}

export function asBlocks<Value>(value: Value): PortableTextBlock[] {
  return Array.isArray(value) ? value.filter(isPortableTextBlock) : [];
}

export function asDate(
  value: Date | string | null | undefined
): Date | undefined {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value;
  }

  if (!isString(value) || value.length === 0) return undefined;

  const parsed = new Date(value);

  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}
