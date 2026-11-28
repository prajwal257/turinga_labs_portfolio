import React from 'react';
import styles from "./HeroBlog.module.scss";
import Link from 'next/link';

function HeroBlog({
  slug,
  title,
  subtitle,
  excerpt,
  description,
  tags = [],
  duration,
  readTime,
  date,
  coverImage,
  index = 0
}) {
  const postUrl = slug ? `/blogs/${slug}` : `/blogs/${index}`;
  const displayImage = coverImage || `/assets/logo-${(index % 3) + 1}.jpeg`;
  const displaySummary = subtitle || excerpt || description || "";
  const displayDuration = duration || readTime || "5 min read";

  return (
    <Link href={postUrl} className={styles.HeroBlog}>
      <div className={styles.BlogThumbnail}>
        <img src={displayImage} alt={title} />
      </div>
      <div className={styles.BlogInner}>
        {tags && tags.length > 0 && (
          <div className={styles.TagList}>
            {tags.slice(0, 2).map((tag, i) => (
              <span key={i} className={styles.TagBadge}>{tag}</span>
            ))}
          </div>
        )}
        <h5>{title}</h5>
        <h6>{displaySummary}</h6>
        <div className={styles.BlogMeta}>
          <span>{date}</span>
          <span>•</span>
          <span>{displayDuration}</span>
        </div>
      </div>
    </Link>
  );
}

export default HeroBlog;
