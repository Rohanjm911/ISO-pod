import { PageHeader } from '@/components/PageHeader';
import { Shelves } from '@/components/music/ShelfView';
import { LoadError, NeedsExtension } from '@/components/music/States';
import { useExplore, useYouTubeReady } from '@/data/music/queries';
import { NewSkeleton } from '@/skeletons/PageSkeletons';

/** New: YouTube Music's Explore (new albums and singles, trending, new videos). */
export default function NewPage() {
  const { missing } = useYouTubeReady();
  const explore = useExplore();

  if (missing) {
    return (
      <>
        <PageHeader title="New" />
        <NeedsExtension />
      </>
    );
  }
  if (explore.isError) {
    return (
      <>
        <PageHeader title="New" />
        <LoadError error={explore.error} onRetry={() => void explore.refetch()} />
      </>
    );
  }
  if (!explore.data) return <NewSkeleton />;
  return (
    <div className="animate-fade-in">
      <PageHeader title="New" />
      <div
        className="mx-(--body-gutter) mb-5 rounded-[14px] border border-divider/70 px-4 py-3 backdrop-blur-md"
        style={{
          background: 'linear-gradient(120deg, color-mix(in srgb, var(--keyColor) 14%, transparent), transparent 65%)',
        }}
      >
        <div className="type-title-3-emphasized text-primary">Fresh Releases &amp; Trending</div>
        <div className="type-callout text-secondary">New albums, singles, and charts updated from your music feed</div>
      </div>
      <Shelves shelves={explore.data} />
    </div>
  );
}
