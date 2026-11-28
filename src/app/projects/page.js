import ProjectsClient from "./ProjectsClient";
import { SITE_URL } from "../../lib/site";

export const metadata = {
  title: "Projects",
  description:
    "Explore AI engineering projects, distributed pipelines, speech-to-text analytics, and open-source diffusion models built by Prajwal Dwivedi.",
  alternates: {
    canonical: `${SITE_URL}/projects/`,
  },
  openGraph: {
    title: "Projects | Prajwal Dwivedi",
    description:
      "Explore AI engineering projects, distributed pipelines, and open-source models built by Prajwal Dwivedi.",
    url: `${SITE_URL}/projects/`,
  },
};

export default function ProjectsPage() {
  return <ProjectsClient />;
}
