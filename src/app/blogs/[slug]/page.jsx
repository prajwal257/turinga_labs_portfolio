import React from "react";
import Link from "next/link";
import { getAllBlogSlugs, getBlogBySlug } from "../../../lib/blogs";
import { SITE_URL, toIsoDate } from "../../../lib/site";
import Navbar from "../../../../components/Navbar/Navbar";
import Footer from "../../../../components/Footer/Footer";
import HeroContact from "../../../../components/HeroContact/HeroContact";
import styles from "./BlogPost.module.scss";

export async function generateStaticParams() {
  return getAllBlogSlugs();
}

function renderInlineLinks(text) {
  if (typeof text !== "string" || (!text.includes("http") && !text.includes("]("))) {
    return text;
  }
  const tokenRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s)<>]+)/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    if (match[1] && match[2]) {
      parts.push(
        <a
          key={`link-${key++}`}
          href={match[2]}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.InlineLink}
        >
          {match[1]}
        </a>
      );
    } else if (match[3]) {
      const url = match[3].replace(/[.,;:!?]+$/, "");
      const trailing = match[3].slice(url.length);
      parts.push(
        <a
          key={`link-${key++}`}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.InlineLink}
        >
          {url}
        </a>
      );
      if (trailing) parts.push(trailing);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts.length > 0 ? parts : text;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const blog = getBlogBySlug(slug);

  if (!blog) {
    return {
      title: "Blog Post Not Found",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const postUrl = `${SITE_URL}/blogs/${slug}/`;
  const markdownUrl = `${SITE_URL}/blogs/${slug}.md`;
  const isoDate = toIsoDate(blog.date);
  const ogImage = blog.coverImage
    ? (blog.coverImage.startsWith("http") ? blog.coverImage : `${SITE_URL}${blog.coverImage}`)
    : `${SITE_URL}/assets/Output_2.png`;
  const description = blog.subtitle || blog.excerpt || `Read ${blog.title} by ${blog.author?.name || "Prajwal Dwivedi"}`;

  return {
    title: blog.title,
    description: description,
    keywords: blog.tags || [],
    authors: [{ name: blog.author?.name || "Prajwal Dwivedi", url: `${SITE_URL}/` }],
    alternates: {
      canonical: postUrl,
      types: {
        "text/markdown": markdownUrl,
      },
    },
    openGraph: {
      type: "article",
      title: blog.title,
      description: description,
      url: postUrl,
      siteName: "Turinga Lab — Prajwal Dwivedi",
      publishedTime: isoDate,
      authors: [blog.author?.name || "Prajwal Dwivedi"],
      tags: blog.tags || [],
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: blog.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: blog.title,
      description: description,
      images: [ogImage],
    },
  };
}

export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  const blog = getBlogBySlug(slug);

  if (!blog) {
    return (
      <div className="font-[family-name:var(--font-geist-sans)] RootElement">
        <Navbar />
      <main className={styles.ArticleContainer}>
          <div className={styles.NotFoundContainer}>
            <h2>Article Not Found</h2>
            <p>The blog post you requested could not be located.</p>
            <Link href="/blogs">← Back to all articles</Link>
          </div>
        </main>
        <HeroContact />
        <Footer />
      </div>
    );
  }

  const sections = Array.isArray(blog.sections) ? blog.sections : [];
  const postUrl = `${SITE_URL}/blogs/${slug}/`;
  const isoDate = toIsoDate(blog.date);
  const ogImage = blog.coverImage
    ? (blog.coverImage.startsWith("http") ? blog.coverImage : `${SITE_URL}${blog.coverImage}`)
    : `${SITE_URL}/assets/Output_2.png`;

  // Aggregate plain text for Schema.org articleBody
  const articleBodyText = sections
    .map((s) => s.text || (Array.isArray(s.items) ? s.items.join(". ") : ""))
    .filter(Boolean)
    .join(" ");

  // Schema.org BlogPosting / TechArticle
  const blogPostingJsonLd = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: blog.title,
    description: blog.subtitle || blog.excerpt,
    image: [ogImage],
    datePublished: isoDate,
    dateModified: isoDate,
    author: {
      "@type": "Person",
      name: blog.author?.name || "Prajwal Dwivedi",
      url: `${SITE_URL}/`,
    },
    publisher: {
      "@type": "Person",
      name: "Prajwal Dwivedi",
      url: `${SITE_URL}/`,
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": postUrl,
    },
    keywords: Array.isArray(blog.tags) ? blog.tags.join(", ") : "",
    articleBody: articleBodyText,
  };

  // Schema.org BreadcrumbList
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: `${SITE_URL}/`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Blogs",
        item: `${SITE_URL}/blogs/`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: blog.title,
        item: postUrl,
      },
    ],
  };

  return (
    <div className="font-[family-name:var(--font-geist-sans)] RootElement">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(blogPostingJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <Navbar />

      <main className={styles.ArticleContainer}>
        <Link href="/blogs" className={styles.TopBackLink}>← Back to all articles</Link>
        <article
          className={styles.ArticleWrapper}
          itemScope
          itemType="https://schema.org/TechArticle"
        >
          <meta itemProp="mainEntityOfPage" content={postUrl} />

          <header className={styles.ArticleHeader}>
            {blog.tags && blog.tags.length > 0 && (
              <div className={styles.TagList}>
                {blog.tags.map((tag, idx) => (
                  <span key={idx} className={styles.TagBadge} itemProp="keywords">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            <h1 itemProp="headline">{blog.title}</h1>

            {blog.subtitle && (
              <p className={styles.Subtitle} itemProp="alternativeHeadline">
                {blog.subtitle}
              </p>
            )}

            <div className={styles.MetaBar}>
              {blog.author && (
                <span
                  className={styles.Author}
                  itemProp="author"
                  itemScope
                  itemType="https://schema.org/Person"
                >
                  By <span itemProp="name">{blog.author.name}</span>
                </span>
              )}
              {blog.date && (
                <time itemProp="datePublished" dateTime={isoDate}>
                  {blog.date}
                </time>
              )}
              {(blog.duration || blog.readTime) && (
                <span>• {blog.duration || blog.readTime}</span>
              )}
            </div>
          </header>

          {blog.coverImage && (
            <div className={styles.CoverImageContainer}>
              <img
                src={blog.coverImage}
                alt={blog.title}
                itemProp="image"
                loading="eager"
              />
            </div>
          )}

          <div className={styles.ArticleBody} itemProp="articleBody">
            {sections.map((section, index) => {
              switch (section.type) {
                case "heading": {
                  const level = section.level || 2;
                  if (level === 2) {
                    return (
                      <h2 key={index} className={styles.Heading2}>
                        {section.text}
                      </h2>
                    );
                  } else if (level === 3) {
                    return (
                      <h3 key={index} className={styles.Heading3}>
                        {section.text}
                      </h3>
                    );
                  } else {
                    return (
                      <h4 key={index} className={styles.Heading4}>
                        {section.text}
                      </h4>
                    );
                  }
                }

                case "subheading": {
                  return (
                    <h3 key={index} className={styles.Heading3}>
                      {section.text}
                    </h3>
                  );
                }

                case "paragraph": {
                  return (
                    <p key={index} className={styles.Paragraph}>
                      {renderInlineLinks(section.text)}
                    </p>
                  );
                }

                case "code": {
                  return (
                    <div key={index} className={styles.CodeContainer}>
                      {section.language && (
                        <span className={styles.LanguageBadge}>
                          {section.language}
                        </span>
                      )}
                      <pre>
                        <code>{section.code}</code>
                      </pre>
                    </div>
                  );
                }

                case "callout": {
                  const variant = section.variant || "info";
                  return (
                    <aside
                      key={index}
                      className={`${styles.Callout} ${styles[variant] || ""}`}
                    >
                      {section.title && <h5>{section.title}</h5>}
                      <p>{renderInlineLinks(section.text)}</p>
                    </aside>
                  );
                }

                case "quote": {
                  return (
                    <blockquote key={index} className={styles.Quote}>
                      <p>"{section.text}"</p>
                      {section.author && <cite>— {section.author}</cite>}
                    </blockquote>
                  );
                }

                case "list": {
                  const items = Array.isArray(section.items) ? section.items : [];
                  if (section.ordered) {
                    return (
                      <ol key={index} className={styles.OrderedList}>
                        {items.map((item, i) => (
                          <li key={i}>{renderInlineLinks(item)}</li>
                        ))}
                      </ol>
                    );
                  }
                  return (
                    <ul key={index} className={styles.UnorderedList}>
                      {items.map((item, i) => (
                        <li key={i}>{renderInlineLinks(item)}</li>
                      ))}
                    </ul>
                  );
                }

                case "table": {
                  const headers = Array.isArray(section.headers) ? section.headers : [];
                  const rows = Array.isArray(section.rows) ? section.rows : [];
                  return (
                    <div key={index} className={styles.TableWrapper}>
                      <table className={styles.Table}>
                        {headers.length > 0 && (
                          <thead>
                            <tr>
                              {headers.map((h, i) => (
                                <th key={i}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                        )}
                        <tbody>
                          {rows.map((row, i) => (
                            <tr key={i}>
                              {(Array.isArray(row) ? row : []).map((cell, j) => (
                                <td key={j}>{renderInlineLinks(cell)}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                }

                case "image": {
                  return (
                    <figure key={index} className={styles.ImageFigure}>
                      <img src={section.src} alt={section.alt || section.caption || "Illustration"} loading="lazy" />
                      {section.caption && (
                        <figcaption>{section.caption}</figcaption>
                      )}
                    </figure>
                  );
                }

                default:
                  return (
                    <p key={index} className={styles.Paragraph}>
                      {section.text || JSON.stringify(section)}
                    </p>
                  );
              }
            })}
          </div>

          <footer className={styles.PostFooter}>
            <Link href="/blogs" className={styles.BackLink}>
              <span>←</span> Back to all articles
            </Link>
          </footer>
        </article>
      </main>

      <HeroContact />
      <Footer />
    </div>
  );
}
