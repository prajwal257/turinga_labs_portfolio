import fs from "fs";
import path from "path";

const SITE_URL = "https://turingalab.in";
const ROOT_DIR = process.cwd();
const BLOGS_DATA_DIR = path.join(ROOT_DIR, "src", "data", "blogs");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const PUBLIC_BLOGS_DIR = path.join(PUBLIC_DIR, "blogs");

function toIsoDate(dateStr) {
  if (!dateStr) return "";
  const parsed = new Date(`${dateStr} UTC`);
  if (Number.isNaN(parsed.getTime())) {
    const fallback = new Date(dateStr);
    return Number.isNaN(fallback.getTime()) ? dateStr : fallback.toISOString().split("T")[0];
  }
  return parsed.toISOString().split("T")[0];
}

function escapeTableCell(cell) {
  return String(cell ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
}

function renderSectionToMarkdown(section) {
  switch (section.type) {
    case "heading": {
      const level = Math.min(Math.max(section.level || 2, 1), 6);
      return `${"#".repeat(level)} ${section.text}`;
    }
    case "subheading":
      return `### ${section.text}`;
    case "paragraph":
      return section.text || "";
    case "code": {
      const lang = section.language || "";
      return `\`\`\`${lang}\n${section.code || ""}\n\`\`\``;
    }
    case "callout": {
      const title = section.title ? `**${section.title}**\n> ` : "";
      return `> ${title}${section.text || ""}`;
    }
    case "quote": {
      const author = section.author ? `\n> — ${section.author}` : "";
      return `> "${section.text || ""}"${author}`;
    }
    case "list": {
      const items = Array.isArray(section.items) ? section.items : [];
      return items
        .map((item, idx) => (section.ordered ? `${idx + 1}. ${item}` : `- ${item}`))
        .join("\n");
    }
    case "table": {
      const headers = Array.isArray(section.headers) ? section.headers : [];
      const rows = Array.isArray(section.rows) ? section.rows : [];
      if (headers.length === 0 && rows.length === 0) return "";
      const colCount = Math.max(headers.length, ...rows.map((r) => (Array.isArray(r) ? r.length : 0)));
      const headerRow = headers.length > 0
        ? `| ${headers.map(escapeTableCell).join(" | ")} |`
        : `| ${Array(colCount).fill("").join(" | ")} |`;
      const sepRow = `| ${Array(colCount).fill("---").join(" | ")} |`;
      const bodyRows = rows.map((row) => {
        const cells = Array.isArray(row) ? row : [];
        return `| ${cells.map(escapeTableCell).join(" | ")} |`;
      });
      return [headerRow, sepRow, ...bodyRows].join("\n");
    }
    case "image": {
      const alt = section.alt || section.caption || "Illustration";
      const src = section.src?.startsWith("http") ? section.src : `${SITE_URL}${section.src}`;
      return `![${alt}](${src})`;
    }
    default:
      return section.text || "";
  }
}

function renderBlogToMarkdown(blog) {
  const lines = [];
  const postUrl = `${SITE_URL}/blogs/${blog.slug}/`;
  const isoDate = toIsoDate(blog.date);

  lines.push(`# ${blog.title}`);
  lines.push("");
  if (blog.subtitle) {
    lines.push(`> ${blog.subtitle}`);
    lines.push("");
  }
  lines.push(`- **URL:** ${postUrl}`);
  lines.push(`- **Author:** ${blog.author?.name || "Prajwal Dwivedi"}`);
  if (isoDate) lines.push(`- **Published:** ${isoDate}`);
  if (blog.duration || blog.readTime) lines.push(`- **Read Time:** ${blog.duration || blog.readTime}`);
  if (Array.isArray(blog.tags) && blog.tags.length > 0) {
    lines.push(`- **Tags:** ${blog.tags.join(", ")}`);
  }
  lines.push("");

  const sections = Array.isArray(blog.sections) ? blog.sections : [];
  for (const section of sections) {
    const md = renderSectionToMarkdown(section);
    if (md) {
      lines.push(md);
      lines.push("");
    }
  }

  return lines.join("\n").trim() + "\n";
}

function main() {
  const indexPath = path.join(BLOGS_DATA_DIR, "index.json");
  const blogIndex = JSON.parse(fs.readFileSync(indexPath, "utf-8"));

  fs.mkdirSync(PUBLIC_BLOGS_DIR, { recursive: true });

  const fullArticles = [];
  const llmsBlogLinks = [];

  for (const entry of blogIndex) {
    const postPath = path.join(BLOGS_DATA_DIR, `${entry.slug}.json`);
    const blog = fs.existsSync(postPath)
      ? JSON.parse(fs.readFileSync(postPath, "utf-8"))
      : entry;

    const markdown = renderBlogToMarkdown(blog);
    const outMdPath = path.join(PUBLIC_BLOGS_DIR, `${entry.slug}.md`);
    fs.writeFileSync(outMdPath, markdown, "utf-8");

    const summary = blog.subtitle || blog.excerpt || "";
    llmsBlogLinks.push(
      `- [${blog.title}](${SITE_URL}/blogs/${entry.slug}.md) ([HTML](${SITE_URL}/blogs/${entry.slug}/)): ${summary}`
    );
    fullArticles.push(markdown);
  }

  const llmsTxt = [
    "# Turinga Lab — Prajwal Dwivedi",
    "",
    "> Technical portfolio, benchmarks, and engineering guides by Prajwal Dwivedi (AI Engineer & Systems Architect) covering local LLM inference, MoE optimization, Agentic AI, and distributed ML systems.",
    "",
    "## Key Pages",
    "",
    `- [Home](${SITE_URL}/): Overview, experience, and featured work`,
    `- [Engineering & AI Blog](${SITE_URL}/blogs/): All technical guides and lab notebooks`,
    `- [Projects](${SITE_URL}/projects/): Open-source AI tools and distributed pipelines`,
    `- [About](${SITE_URL}/about/): Background and engineering expertise`,
    `- [Full Blog Corpus (Markdown)](${SITE_URL}/llms-full.txt): All published guides concatenated in plain Markdown`,
    "",
    "## Technical Guides & Articles",
    "",
    ...llmsBlogLinks,
    "",
  ].join("\n");

  fs.writeFileSync(path.join(PUBLIC_DIR, "llms.txt"), llmsTxt, "utf-8");

  const llmsFullTxt = [
    "# Turinga Lab — Full Technical Articles Corpus",
    "",
    `Source: ${SITE_URL}/blogs/`,
    "",
    "---",
    "",
    fullArticles.join("\n---\n\n"),
  ].join("\n");

  fs.writeFileSync(path.join(PUBLIC_DIR, "llms-full.txt"), llmsFullTxt, "utf-8");

  console.log(
    `Generated public/llms.txt, public/llms-full.txt, and ${blogIndex.length} markdown files in public/blogs/`
  );
}

main();
