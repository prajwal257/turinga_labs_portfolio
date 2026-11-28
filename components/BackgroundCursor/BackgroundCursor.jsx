"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import styles from "./BackgroundCursor.module.scss";

export default function BackgroundCursor() {
  const gradientRef = useRef(null);
  const trailRef = useRef(null);

  useEffect(() => {
    const trail = trailRef.current;
    const gradient = gradientRef.current;
    if (!trail) return;

    const smoothPointer = {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    };
    const totalPoints = 45;
    let points = [];
    const baseStrokeWidth = 500;
    const cursorScale = { value: 1 }; // Always start visible

    let isIdle = false;
    let idleTimer = null;

    const handleMouseMove = (event) => {
      isIdle = false;

      // Scale back to 1 immediately when mouse moves
      gsap.to(cursorScale, {
        value: 1,
        duration: 0.2,
        ease: "power2.out",
        overwrite: "auto",
      });

      const svgEl = trail.ownerSVGElement;
      const rect = svgEl ? svgEl.getBoundingClientRect() : { left: 0, top: 0 };
      const targetX = event.clientX - rect.left;
      const targetY = event.clientY - rect.top;

      gsap.to(smoothPointer, {
        x: targetX,
        y: targetY,
        duration: 0.28,
        ease: "power2.out",
      });

      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        isIdle = true;
      }, 350);
    };

    const handleMouseEnter = (event) => {
      isIdle = false;
      const svgEl = trail.ownerSVGElement;
      const rect = svgEl ? svgEl.getBoundingClientRect() : { left: 0, top: 0 };
      smoothPointer.x = event.clientX - rect.left;
      smoothPointer.y = event.clientY - rect.top;
      points = [{ ...smoothPointer }];

      gsap.to(cursorScale, {
        value: 1,
        duration: 0.2,
        ease: "power2.out",
        overwrite: "auto",
      });
    };

    const handleMouseLeave = () => {
      isIdle = true;
      if (idleTimer) clearTimeout(idleTimer);
      gsap.to(cursorScale, {
        value: 0,
        duration: 0.5,
        ease: "power2.out",
        overwrite: "auto",
      });
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseenter", handleMouseEnter);
    window.addEventListener("mouseleave", handleMouseLeave);

    let animationFrameId;

    function updatePath() {
      points.unshift({ ...smoothPointer });
      while (points.length > totalPoints) {
        points.pop();
      }

      // Check distance of all trailing points from head
      const head = points[0];
      let maxDistFromHead = 0;
      for (let i = 1; i < points.length; i++) {
        const dist = Math.hypot(points[i].x - head.x, points[i].y - head.y);
        if (dist > maxDistFromHead) {
          maxDistFromHead = dist;
        }
      }

      // Smoothly scale down ONLY when mouse has been idle (350ms) AND trail has finished following (< 8px)
      if (isIdle && maxDistFromHead < 8) {
        gsap.to(cursorScale, {
          value: 0,
          duration: 0.6,
          ease: "power2.out",
          overwrite: "auto",
        });
      }

      const currentScale = cursorScale.value;
      const currentWidth = baseStrokeWidth * currentScale;

      trail.setAttribute("stroke-width", currentWidth);
      trail.style.strokeWidth = `${currentWidth}px`;
      trail.style.opacity = currentScale;

      // Draw path with smooth Quadratic Bézier midpoint curve interpolation
      if (points.length > 2 && currentScale > 0.005) {
        let d = `M ${points[0].x} ${points[0].y}`;
        for (let i = 1; i < points.length - 1; i++) {
          const xc = (points[i].x + points[i + 1].x) / 2;
          const yc = (points[i].y + points[i + 1].y) / 2;
          d += ` Q ${points[i].x} ${points[i].y}, ${xc} ${yc}`;
        }
        d += ` L ${points[points.length - 1].x} ${points[points.length - 1].y}`;
        trail.setAttribute("d", d);

        if (gradient) {
          const tail = points[points.length - 1];
          const dx = tail.x - head.x;
          const dy = tail.y - head.y;
          const dist = Math.hypot(dx, dy);

          // Head of cursor is dark orange (x1, y1)
          gradient.setAttribute("x1", head.x);
          gradient.setAttribute("y1", head.y);

          // Tail is dark blue (x2, y2)
          if (dist < 5) {
            gradient.setAttribute("x2", head.x + 30);
            gradient.setAttribute("y2", head.y + 30);
          } else {
            gradient.setAttribute("x2", tail.x);
            gradient.setAttribute("y2", tail.y);
          }
        }
      }

      animationFrameId = requestAnimationFrame(updatePath);
    }

    updatePath();

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseenter", handleMouseEnter);
      window.removeEventListener("mouseleave", handleMouseLeave);
      if (idleTimer) clearTimeout(idleTimer);
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, []);

  return (
    <svg className={styles.svg} aria-hidden="true">
      <defs>
        <linearGradient
          id="cursorGradient"
          ref={gradientRef}
          gradientUnits="userSpaceOnUse"
        >
          {/* Starts with dark orange, smoothly transitions, trails with dark blue */}
          <stop offset="0%" stopColor="#D35400" />
          <stop offset="35%" stopColor="#B91C1C" />
          <stop offset="70%" stopColor="#1E3A8A" />
          <stop offset="100%" stopColor="#0B1B3D" />
        </linearGradient>
      </defs>
      <path
        ref={trailRef}
        d=""
        className={styles.trail}
        stroke="url(#cursorGradient)"
      />
    </svg>
  );
}
