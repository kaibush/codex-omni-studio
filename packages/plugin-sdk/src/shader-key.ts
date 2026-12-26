/** Key for baked artwork only. Whitespace around package sources may be trimmed on save. */
export function hashShader(source: string): string {
  const src = source.trim();
  let h = 2166136261;
  for (let i = 0; i < src.length; i++) h = Math.imul(h ^ src.charCodeAt(i), 16777619);
  return `${src.length}-${(h >>> 0).toString(36)}`;
}
