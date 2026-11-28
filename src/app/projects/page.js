import ProjectsClient from "./ProjectsClient";

export const metadata = {
  title: "Projects",
  description:
    "Explore AI engineering projects, distributed pipelines, speech-to-text analytics, and open-source diffusion models built by Prajwal Dwivedi.",
  alternates: {
    canonical: "https://prajwal257.github.io/turinga_labs_portfolio/projects",
  },
  openGraph: {
    title: "Projects | Prajwal Dwivedi",
    description:
      "Explore AI engineering projects, distributed pipelines, and open-source models built by Prajwal Dwivedi.",
    url: "https://prajwal257.github.io/turinga_labs_portfolio/projects",
  },
};

export default function ProjectsPage() {
  return <ProjectsClient />;
}
