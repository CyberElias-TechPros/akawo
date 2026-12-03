import type { Metadata } from 'next';
import { AuthProvider } from '@/lib/auth/AuthProvider';
import { Toaster } from '@/components/ui';
import './globals.css';

export const metadata: Metadata = {
    title: 'Akawo — Save together, build what matters',
    description:
        'Akawo is a Nigerian savings and contribution platform. Create contributions, pay securely by card or bank-transfer proof, and verify your identity in minutes.',
    openGraph: {
        type: 'website',
        siteName: 'Akawo',
        title: 'Akawo — Save together, build what matters',
        description:
            'A Nigerian savings and contribution platform. Create contributions, pay by card or transfer proof, verify your identity in minutes.',
        locale: 'en_NG',
    },
};

const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Akawo',
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    description: 'Nigerian savings and contribution platform.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en">
            <head>
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
                <link
                    href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap"
                    rel="stylesheet"
                />
                <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
            </head>
            <body>
                <AuthProvider>
                    {children}
                    <Toaster />
                </AuthProvider>
            </body>
        </html>
    );
}
