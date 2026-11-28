import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  metadataBase: new URL("https://prajwal257.github.io/turinga_labs_portfolio"),
  title: {
    default: "Prajwal Dwivedi | AI Engineer & Systems Architect",
    template: "%s | Prajwal Dwivedi",
  },
  description:
    "Portfolio and technical articles of Prajwal Dwivedi — AI Engineer at L&T. Specializing in Agentic AI, Distributed Systems, Large Language Models, and High-Performance ML Pipelines.",
  keywords: [
    "Prajwal Dwivedi",
    "AI Engineer",
    "Machine Learning",
    "Agentic AI",
    "Generative AI",
    "Distributed Systems",
    "FastAPI",
    "PyTorch",
    "Next.js",
    "Larsen & Toubro",
    "IBM",
    "Samsung",
  ],
  authors: [{ name: "Prajwal Dwivedi", url: "https://prajwal257.github.io/turinga_labs_portfolio" }],
  creator: "Prajwal Dwivedi",
  publisher: "Prajwal Dwivedi",
  icons: {
    icon: "/favicon.ico",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://prajwal257.github.io/turinga_labs_portfolio",
    siteName: "Prajwal Dwivedi Portfolio",
    title: "Prajwal Dwivedi | AI Engineer & Systems Architect",
    description:
      "Portfolio and technical articles of Prajwal Dwivedi — AI Engineer at L&T. Specializing in Agentic AI, Distributed Systems, and High-Performance ML Pipelines.",
    images: [
      {
        url: "/assets/Output_2.png",
        width: 1200,
        height: 630,
        alt: "Prajwal Dwivedi - AI Engineer Portfolio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Prajwal Dwivedi | AI Engineer & Systems Architect",
    description:
      "Portfolio and technical articles of Prajwal Dwivedi — AI Engineer at L&T. Specializing in Agentic AI and Distributed ML.",
    images: ["/assets/Output_2.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({ children }) {
  const jsonLdPerson = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Prajwal Dwivedi",
    jobTitle: "AI Engineer",
    worksFor: {
      "@type": "Organization",
      name: "Larsen & Toubro",
    },
    alumniOf: "IBM India",
    url: "https://prajwal257.github.io/turinga_labs_portfolio",
    sameAs: [
      "https://github.com/prajwal257",
      "https://linkedin.com",
    ],
    knowsAbout: [
      "Artificial Intelligence",
      "Agentic AI",
      "Deep Learning",
      "Distributed Systems",
      "PyTorch",
      "FastAPI",
      "Next.js",
    ],
  };

  // Anti-flash blocking script to read theme before DOM paint
  const themeInitScript = `
    (function() {
      try {
        var saved = localStorage.getItem('portfolio-theme');
        var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        var theme = saved || (prefersDark ? 'dark' : 'light');
        document.documentElement.setAttribute('data-theme', theme);
        if (theme === 'dark') {
          document.documentElement.classList.add('dark');
          document.documentElement.classList.remove('light');
        } else {
          document.documentElement.classList.add('light');
          document.documentElement.classList.remove('dark');
        }
      } catch (e) {}
    })();
  `;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdPerson) }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
