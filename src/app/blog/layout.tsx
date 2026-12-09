import type { Metadata } from 'next';
import './blog.css';

export const metadata: Metadata = {
  title: 'Tumanza Journal — Wellness & Organic Living',
  description: 'Explore the Tumanza Journal for expert insights on Himalayan Shilajit, organic dry fruits, herbs, teas, and natural wellness tips for your family.',
  alternates: { canonical: '/blog' },
};

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="blog-wrapper">
      {children}
    </div>
  );
}
