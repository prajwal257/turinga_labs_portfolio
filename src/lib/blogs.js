import fs from "fs";
import path from "path";
import blogIndex from "../data/blogs/index.json";

/**
 * Returns the index list of all blog posts with their metadata.
 */
export function getAllBlogs() {
  return blogIndex;
}

/**
 * Returns all blog slugs for static params generation.
 */
export function getAllBlogSlugs() {
  return blogIndex.map((blog) => ({
    slug: blog.slug,
  }));
}

/**
 * Reads and returns the complete blog JSON data for a specific slug or index.
 * @param {string} slugOrId
 */
export function getBlogBySlug(slugOrId) {
  try {
    const blogsDir = path.join(process.cwd(), "src", "data", "blogs");

    // 1. Direct slug match
    let filePath = path.join(blogsDir, `${slugOrId}.json`);
    if (fs.existsSync(filePath)) {
      const rawData = fs.readFileSync(filePath, "utf-8");
      return JSON.parse(rawData);
    }

    // 2. Check if slugOrId is a numeric index (for backwards compatibility)
    const numericIndex = parseInt(slugOrId, 10);
    if (!isNaN(numericIndex) && blogIndex[numericIndex]) {
      const matchedSlug = blogIndex[numericIndex].slug;
      filePath = path.join(blogsDir, `${matchedSlug}.json`);
      if (fs.existsSync(filePath)) {
        const rawData = fs.readFileSync(filePath, "utf-8");
        return JSON.parse(rawData);
      }
      return blogIndex[numericIndex];
    }
  } catch (error) {
    console.error(`Error loading blog post for "${slugOrId}":`, error);
  }

  // 3. Fallback: check index.json
  const fallback = blogIndex.find((b) => b.slug === slugOrId);
  return fallback || null;
}
