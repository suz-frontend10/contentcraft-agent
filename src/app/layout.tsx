import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'GenCraft — Instagram Creator & Brand Collaboration Studio',
  description: 'Connect brands with vetted Instagram content creators for Reels, Carousels, Stories, UGC campaigns, paid usage rights, and deliverable approvals.',
  icons: {
    icon: '/favicon.ico',
  },
  openGraph: {
    title: 'GenCraft — Instagram Creator & Brand Collaboration Studio',
    description: 'Connect brands with vetted Instagram content creators for Reels, Carousels, Stories, UGC campaigns, paid usage rights, and deliverable approvals.',
    siteName: 'GenCraft',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GenCraft — Instagram Creator & Brand Collaboration Studio',
    description: 'Connect brands with vetted Instagram content creators for Reels, Carousels, Stories, UGC campaigns, paid usage rights, and deliverable approvals.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="light">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = localStorage.getItem('gencraft_theme') || localStorage.getItem('createai_theme');
                  if (saved === 'dark') {
                    document.documentElement.classList.add('dark');
                    document.documentElement.classList.remove('light');
                  } else {
                    document.documentElement.classList.add('light');
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="antialiased min-h-screen bg-[#FAFAFA] text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 selection:bg-rose-600 selection:text-white">
        {children}
      </body>
    </html>
  );
}
