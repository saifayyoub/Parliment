import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Filenames captured from URLs are often percent-encoded; decode only for display. */
export function decodeDocumentLabel(label: string) {
  try {
    return decodeURIComponent(label);
  } catch {
    return label;
  }
}
