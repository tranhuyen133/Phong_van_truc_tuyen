import type { Metadata } from 'next';
import { Suspense } from 'react';
import { TrackEditPage } from '@/features/quan-tri/track-config-page';

export const metadata: Metadata = { title: 'Sửa vị trí' };

export default function Page() {
  // Route động: useParams phải nằm trong Suspense khi bật cacheComponents.
  return (
    <Suspense>
      <TrackEditPage />
    </Suspense>
  );
}
