import clsx, { type ClassValue } from 'clsx';

/** Tiny class joiner – kept as `cn` so call sites read naturally. */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}
