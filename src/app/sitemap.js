import blogIndex from "../data/blogs/index.json";
import { SITE_URL } from "../lib/site";

export const dynamic = "force-static";

export default function sitemap() {
  const siteUrl = SITE_URL;

  // Static routes
  const staticRoutes = [
    {
      url: `${siteUrl}/`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${siteUrl}/about/`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/blogs/`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/projects/`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/contact/`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.5,
    },
  ];

  // Blog dynamic routes
  const blogRoutes = blogIndex.map((blog) => ({
    url: `${siteUrl}/blogs/${blog.slug}/`,
    lastModified: blog.date ? new Date(`${blog.date} UTC`) : new Date(),
    changeFrequency: "monthly",
    priority: 0.85,
  }));

  // Project dynamic routes
  const projectRoutes = [1, 2, 3].map((id) => ({
    url: `${siteUrl}/projects/${id}/`,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: 0.75,
  }));

  return [...staticRoutes, ...blogRoutes, ...projectRoutes];
}
