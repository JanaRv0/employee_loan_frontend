import type { Metadata } from 'next';
import { Manrope } from 'next/font/google';
import 'bootstrap/dist/css/bootstrap.min.css';
import './globals.css';
import { GlobalErrorPopup } from '@/components/global-error-popup';

const manrope = Manrope({ subsets: ['latin'], display: 'swap' });

export const metadata: Metadata = {
  title: 'University Employees Loans',
  description: 'University employee management and financial loan platform',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={manrope.className}>
        <GlobalErrorPopup />
        {children}
      </body>
    </html>
  );
}
