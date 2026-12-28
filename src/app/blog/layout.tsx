import type { Metadata } from 'next';
import './blog.css';

// No `title` here: a layout-level title resets the inherited root title.template
// for child segments. Each page supplies its own title and inherits `%s | Tumanza`.
export const metadata: Metadata = {
  description:
    'Evidence-reviewed guides to Himalayan herbs, wild teas, organic nuts and spices in the Tumanza Natural Products Knowledge Library.',
};

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="blog-wrapper">
      {children}
    </div>
  );
}
