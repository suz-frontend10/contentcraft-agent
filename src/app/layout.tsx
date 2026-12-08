import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'GenCraft — Instagram Creator Collaboration Studio',
  description:
    'GenCraft makes Instagram creator collaborations simple: discover vetted creators, plan constrained paid or barter campaigns, and manage approvals effortlessly.',
  icons: {
    icon: '/favicon.ico',
  },
  openGraph: {
    title: 'GenCraft — Instagram Creator Collaboration Studio',
    description:
      'GenCraft makes Instagram creator collaborations simple: discover vetted creators, plan constrained paid or barter campaigns, and manage approvals effortlessly.',
    siteName: 'GenCraft',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="light">
      <body className={`${inter.className} antialiased min-h-screen bg-[#FAFAF7] text-[#202522] selection:bg-[#365B4D] selection:text-white`}>
        {children}
      </body>
    </html>
  );
}
