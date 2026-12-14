import {
  Bricolage_Grotesque,
  Plus_Jakarta_Sans,
  Source_Code_Pro,
} from 'next/font/google';
import './globals.css';
import { AuthProvider } from '../context/AuthContext.js';
import Navbar from '../components/layout/Navbar.js';
import Footer from '../components/layout/Footer.js';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
  display: 'swap',
});

const sourceCodePro = Source_Code_Pro({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata = {
  title: 'VibeMeet – Activity-First Community, Events & Meaningful Connections',
  description:
    'Discover real-world run clubs, hiking, climbing, padel, workshops, and hobby events. Verify attendance with QR, join the 24-hour mixer, and connect naturally.',
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${plusJakartaSans.variable} ${sourceCodePro.variable}`}
    >
      <body className="flex flex-col min-h-screen bg-light-surface text-light-on-surface font-body">
        <AuthProvider>
          <Navbar />
          <main className="flex-grow">{children}</main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
