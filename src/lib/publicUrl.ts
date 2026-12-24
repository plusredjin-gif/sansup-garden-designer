/** Public-folder asset path that respects Vite `base` (production `/`, offline `./`). */
export function publicUrl(path: string): string {
  const p = path.startsWith("/") ? path.slice(1) : path;
  return `${import.meta.env.BASE_URL}${p}`;
}
