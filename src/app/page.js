import HomeClient from "./HomeClient";
import { SITE_URL } from "../lib/site";

export const metadata = {
  title: "Prajwal Dwivedi | AI Engineer & Systems Architect",
  description:
    "Portfolio and technical articles of Prajwal Dwivedi — AI Engineer at L&T. Specializing in Agentic AI, Distributed Systems, Large Language Models, and High-Performance ML Pipelines.",
  alternates: {
    canonical: `${SITE_URL}/`,
  },
};

export default function HomePage() {
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Turinga Lab — Prajwal Dwivedi",
    url: `${SITE_URL}/`,
    description:
      "Portfolio and technical insights of Prajwal Dwivedi — AI Engineer at L&T, specializing in Agentic AI and Distributed Systems.",
    author: {
      "@type": "Person",
      name: "Prajwal Dwivedi",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      <HomeClient />
    </>
  );
}
