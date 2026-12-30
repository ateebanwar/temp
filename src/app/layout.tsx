import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Great_Vibes, Noto_Nastaliq_Urdu } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const cormorantGaramond = Cormorant_Garamond({
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-display',
});

const greatVibes = Great_Vibes({
  weight: ['400'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-script',
});

const notoNastaliq = Noto_Nastaliq_Urdu({
  weight: ['400', '500', '600', '700'],
  subsets: ['arabic'],
  display: 'swap',
  variable: '--font-nastaleeq',
});

export const metadata: Metadata = {
  title: 'گُلشنِ معذرت — رخسار کے نام',
  description: 'کچھ لفظ زبان پر نہیں آتے، بس دل میں رہ جاتے ہیں… رخسار کے لیے ایک خاموش معذرت۔',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#090407',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="ur"
      className={`${cormorantGaramond.variable} ${greatVibes.variable} ${notoNastaliq.variable}`}
    >
      <body className="bg-[#090407] text-[#f5e7dc] antialiased">{children}</body>
    </html>
  );
}
