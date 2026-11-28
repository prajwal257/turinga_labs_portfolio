import HomeClient from "./HomeClient";

export const metadata = {
  title: "Prajwal Dwivedi | AI Engineer & Systems Architect",
  description:
    "Portfolio and technical articles of Prajwal Dwivedi — AI Engineer at L&T. Specializing in Agentic AI, Distributed Systems, Large Language Models, and High-Performance ML Pipelines.",
  alternates: {
    canonical: "https://prajwal257.github.io/turinga_labs_portfolio",
  },
};

export default function HomePage() {
  const siteUrl = "https://prajwal257.github.io/turinga_labs_portfolio";

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Prajwal Dwivedi Portfolio",
    url: siteUrl,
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
