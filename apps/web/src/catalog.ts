import type { OmniMarketplacePackageSummary } from '@codex-omni/plugin-sdk';

export type Listing = OmniMarketplacePackageSummary & { publishedAt?: string };
export type Order = 'published' | 'updated' | 'downloads';
export function catalog<T extends Listing>(packages: T[], category: string, query: string, order: Order) {
  const q = query.trim().toLowerCase();
  const visible = packages.filter(p => (category === 'all' || p.category === category) &&
    (!q || [p.name,p.enName,p.id,p.description,p.author,...p.tags].join(' ').toLowerCase().includes(q)));
  // Stable ties preserve registry insertion order, including same-millisecond publishes.
  return visible.sort((a,b) => {
    if (order === 'downloads' && a.downloads !== b.downloads) return b.downloads - a.downloads;
    if (order !== 'published' && a.updatedAt !== b.updatedAt) return b.updatedAt.localeCompare(a.updatedAt);
    return (b.publishedAt ?? b.updatedAt).localeCompare(a.publishedAt ?? a.updatedAt);
  });
}
