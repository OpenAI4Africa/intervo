import type { Metadata } from 'next';
import { Inter, Space_Grotesk, Syne } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const accent = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-accent',
  display: 'swap',
});

const syne = Syne({
  subsets: ['latin'],
  variable: '--font-brand',
  weight: ['500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Intervo – AI Interview Coach',
  description: 'Your intelligent AI interview coach to help you practice and tell your story.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${accent.variable} ${syne.variable} font-sans`}>
        {children}
      </body>
    </html>
  );
}
