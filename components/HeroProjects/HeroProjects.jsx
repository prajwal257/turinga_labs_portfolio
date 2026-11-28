"use client"
import React from 'react'
import styles from "./HeroProjects.module.scss"
import HeroBlog from '../HeroBlog/HeroBlog'
import FeaturedPost from '../FeaturedPost/FeaturedPost'
import blogIndex from '../../src/data/blogs/index.json'

function HeroProjects() {
  const rest = blogIndex.slice(1)

  return (
    <div className={styles.HeroProjects}>
      <h3>Projects/Blogs:</h3>
      <div className={styles.ProjectsContent}>
        <FeaturedPost />
        <div className={styles.ProjectsList}>
          {rest.map((blog, index) => (
            <HeroBlog key={blog.slug || index} {...blog} index={index} />
          ))}
        </div>
      </div>
    </div>
  )
}

export default HeroProjects
