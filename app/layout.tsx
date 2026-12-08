import type { Metadata } from 'next';
import { Manrope } from 'next/font/google';
import 'bootstrap/dist/css/bootstrap.min.css';
import './globals.css';
import { GlobalErrorPopup } from '@/components/global-error-popup';

const manrope = Manrope({ subsets: ['latin'], display: 'swap' });

export const metadata: Metadata = {
  title: 'Employees Portal | University Employees Union – Jaffna',
  description: 'University Employees Union – Jaffna employee portal for employee records, loans, repayments, and change history.',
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
