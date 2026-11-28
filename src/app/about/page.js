import AboutClient from "./AboutClient";
import { SITE_URL } from "../../lib/site";

export const metadata = {
  title: "About Me",
  description:
    "Learn more about Prajwal Dwivedi — AI Engineer at L&T and former Automation Consultant at IBM. Background, technical expertise in Agentic AI and Distributed Systems, and engineering education.",
  alternates: {
    canonical: `${SITE_URL}/about/`,
  },
  openGraph: {
    title: "About Me | Prajwal Dwivedi",
    description:
      "Learn more about Prajwal Dwivedi — AI Engineer at L&T and former Automation Consultant at IBM. Background, technical expertise, and engineering education.",
    url: `${SITE_URL}/about/`,
  },
};

export default function AboutPage() {
  return <AboutClient />;
}
