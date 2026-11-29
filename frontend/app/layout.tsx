import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'GraphAML | Anti-Money Laundering Case Manager',
  description: 'Enterprise hybrid AML detection, graph network topology, and agentic SAR investigation.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="flex h-screen bg-[#F9F9F8] text-slate-900 antialiased overflow-hidden font-sans">
        {/* Navigation Sidebar */}
        <Sidebar />

        {/* Primary Content Column */}
        <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          <TopBar />
          <div className="flex-1 overflow-y-auto p-8">
            {children}
          </div>
        </main>
      </body>
    </html>
  );
}
