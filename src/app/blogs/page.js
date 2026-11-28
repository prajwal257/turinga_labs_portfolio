import React from "react";
import BlogsClient from "./BlogsClient";
import blogIndex from "../../data/blogs/index.json";

export const metadata = {
  title: "Engineering & AI Blog",
  description:
    "In-depth technical articles on distributed machine learning, generative architectures, agentic AI, systems design, and production engineering by Prajwal Dwivedi.",
  keywords: [
    "Machine Learning Blog",
    "Agentic AI",
    "Distributed ML",
    "LLM Architecture",
    "Prajwal Dwivedi Blog",
    "Deep Learning Tutorials",
    "AI Systems Engineering",
  ],
  alternates: {
    canonical: "https://prajwal257.github.io/turinga_labs_portfolio/blogs",
  },
  openGraph: {
    title: "Engineering & AI Blog | Prajwal Dwivedi",
    description:
      "In-depth technical articles on distributed machine learning, generative architectures, agentic AI, systems design, and production engineering.",
    url: "https://prajwal257.github.io/turinga_labs_portfolio/blogs",
    type: "website",
    siteName: "Prajwal Dwivedi Portfolio",
    images: [
      {
        url: "/assets/Output_2.png",
        width: 1200,
        height: 630,
        alt: "Engineering & AI Blog - Prajwal Dwivedi",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Engineering & AI Blog | Prajwal Dwivedi",
    description:
      "In-depth technical articles on distributed machine learning, generative architectures, agentic AI, and systems design.",
    images: ["/assets/Output_2.png"],
  },
};

export default function BlogsPage() {
  const siteUrl = "https://prajwal257.github.io/turinga_labs_portfolio";

  // Schema.org CollectionPage / Blog structured data
  const blogListJsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Engineering & AI Blog",
    description:
      "In-depth technical articles on distributed machine learning, generative architectures, agentic AI, systems design, and production engineering.",
    url: `${siteUrl}/blogs`,
    publisher: {
      "@type": "Person",
      name: "Prajwal Dwivedi",
      url: siteUrl,
    },
    blogPost: blogIndex.map((blog) => ({
      "@type": "BlogPosting",
      headline: blog.title,
      description: blog.subtitle || blog.excerpt,
      url: `${siteUrl}/blogs/${blog.slug}`,
      datePublished: blog.date,
      author: {
        "@type": "Person",
        name: blog.author?.name || "Prajwal Dwivedi",
      },
    })),
  };

  // Breadcrumbs schema
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: siteUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Blogs",
        item: `${siteUrl}/blogs`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(blogListJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <BlogsClient />
    </>
  );
}
