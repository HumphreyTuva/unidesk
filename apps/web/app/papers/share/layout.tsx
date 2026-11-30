import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Share a paper', robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) { return children; }
