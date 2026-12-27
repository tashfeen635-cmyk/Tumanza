import type { Metadata } from 'next';
import './blog.css';

export const metadata: Metadata = {
  title: 'Natural Products Knowledge Library',
  description:
    'Evidence-reviewed guides to Himalayan herbs, wild teas, organic nuts and spices in the Tumanza Natural Products Knowledge Library.',
  alternates: { canonical: '/blog' },
};

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="blog-wrapper">
      {children}
    </div>
  );
}
