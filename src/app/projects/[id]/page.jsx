import ProjectPage from "../../../../components/ProjectPage/ProjectPage";

const SITE_URL = "https://prajwal257.github.io/turinga_labs_portfolio";

const PROJECT_META = {
  "1": {
    title: "Studio Ghibli Image Converter | Open Source AI Model",
    description: "An open-source generative AI tool that converts photos into Studio Ghibli styled artwork using state-of-the-art image-to-image diffusion models.",
    image: "/assets/Output_1.png",
  },
  "2": {
    title: "Interview Intelligence | AI Audio Analyst",
    description: "End-to-end AI candidate interview evaluation pipeline with automated speech-to-text, LLM scoring, and multidimensional radar analytics.",
    image: "/assets/Output_2.png",
  },
  "3": {
    title: "Interview Intelligence | AI Audio Analyst Architecture",
    description: "System architecture and distributed audio processing pipeline for real-time interview intelligence and evaluation.",
    image: "/assets/project-2-architecture.png",
  },
};

export async function generateStaticParams() {
  return [
    { id: "1" },
    { id: "2" },
    { id: "3" },
  ];
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const project = PROJECT_META[id] || {
    title: `Project ${id} | Prajwal Dwivedi`,
    description: "Engineering and AI projects by Prajwal Dwivedi.",
    image: "/assets/Output_2.png",
  };

  const projectUrl = `${SITE_URL}/projects/${id}`;
  const ogImage = `${SITE_URL}${project.image}`;

  return {
    title: project.title,
    description: project.description,
    alternates: {
      canonical: projectUrl,
    },
    openGraph: {
      type: "website",
      title: `${project.title} | Prajwal Dwivedi`,
      description: project.description,
      url: projectUrl,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: project.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${project.title} | Prajwal Dwivedi`,
      description: project.description,
      images: [ogImage],
    },
  };
}

export default async function ProjectPageClient({ params }) {
  const { id } = await params;

  const project = PROJECT_META[id] || {
    title: `Project ${id}`,
    description: "Engineering project by Prajwal Dwivedi",
    image: "/assets/Output_2.png",
  };

  const projectJsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareSourceCode",
    name: project.title,
    description: project.description,
    url: `${SITE_URL}/projects/${id}`,
    author: {
      "@type": "Person",
      name: "Prajwal Dwivedi",
      jobTitle: "AI Engineer",
      url: SITE_URL,
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Projects",
        item: `${SITE_URL}/projects`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: project.title,
        item: `${SITE_URL}/projects/${id}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(projectJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <ProjectPage id={id} />
    </>
  );
}
