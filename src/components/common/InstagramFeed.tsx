'use client';

import React from 'react';
import Image from 'next/image';
import { INSTAGRAM_FEED_SLOT_COUNT } from '@/lib/constants';

export default function InstagramFeed() {
  const [instagramImages, setInstagramImages] = React.useState<string[]>([]);
  const [instagramLoaded, setInstagramLoaded] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;

    fetch('/api/instagram-feed', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data?.images)) {
          setInstagramImages(data.images.map(String).filter(Boolean));
        }
        setInstagramLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setInstagramLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="instagram-feed">
      <div className="instagram-grid">
        {!instagramLoaded
          ? Array.from({ length: INSTAGRAM_FEED_SLOT_COUNT }, (_, i) => (
              <div
                key={`placeholder-${i}`}
                className="instagram-item h-64 bg-gray-100 animate-pulse"
                aria-hidden="true"
              />
            ))
          : instagramImages.map((src, i) => (
              <a
                key={`${src}-${i}`}
                href="https://www.instagram.com/tumanza.official/"
                target="_blank"
                rel="noopener noreferrer"
                className="instagram-item relative block h-64 overflow-hidden"
              >
                <Image
                  src={src}
                  alt={`Instagram ${i + 1}`}
                  fill
                  sizes="(max-width: 768px) 50vw, 33vw"
                  loading="lazy"
                  unoptimized={!src.startsWith('/')}
                  className="object-cover"
                />
                <div className="instagram-overlay">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
                    <rect
                      x="2"
                      y="2"
                      width="20"
                      height="20"
                      rx="5"
                      ry="5"
                      fill="none"
                      stroke="white"
                      strokeWidth="2"
                    ></rect>
                    <circle cx="12" cy="12" r="5" fill="none" stroke="white" strokeWidth="2"></circle>
                    <circle cx="17.5" cy="6.5" r="1.5" fill="white"></circle>
                  </svg>
                </div>
              </a>
            ))}
      </div>
    </section>
  );
}
