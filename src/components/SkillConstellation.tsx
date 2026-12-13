"use client";

import React, { useEffect, useRef } from "react";

interface StarPoint {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  phase: number;
  speed: number;
  warm: boolean;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  alpha: number;
  emerald: boolean;
  thickness: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  color: string;
}

interface RippleWave {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

export function SkillConstellation({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = canvas.parentElement?.clientWidth || 1000;
    let height = canvas.parentElement?.clientHeight || 680;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = canvas.parentElement?.clientWidth || 1000;
      height = canvas.parentElement?.clientHeight || 680;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const starCount = Math.min(130, Math.max(70, Math.floor((width * height) / 9500)));
    const stars: StarPoint[] = Array.from({ length: starCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: i % 9 === 0 ? 1.9 : 0.7 + Math.random() * 0.9,
      baseAlpha: 0.25 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      speed: 0.014 + Math.random() * 0.022,
      warm: i % 6 !== 0,
    }));

    const shootingStars: ShootingStar[] = [];
    const sparks: SparkParticle[] = [];
    const ripples: RippleWave[] = [];
    const pointer = { x: -9999, y: -9999, active: false };

    const spawnShootingStar = (originX?: number, originY?: number, angle?: number) => {
      const startX = originX ?? Math.random() * width * 0.85 + width * 0.08;
      const startY = originY ?? Math.random() * height * 0.35;
      const theta = angle ?? (Math.PI * 0.18 + Math.random() * 0.24);
      const speed = 9.5 + Math.random() * 5.5;
      shootingStars.push({
        x: startX,
        y: startY,
        vx: Math.cos(theta) * speed,
        vy: Math.sin(theta) * speed,
        length: 100 + Math.random() * 80,
        alpha: 1,
        emerald: Math.random() < 0.35,
        thickness: 1.7 + Math.random() * 1.0,
      });
    };

    const spawnBurst = (cx: number, cy: number) => {
      ripples.push({ x: cx, y: cy, r: 4, alpha: 0.55 });
      spawnShootingStar(cx, cy, Math.PI * 0.16 + (Math.random() - 0.5) * 0.22);
      spawnShootingStar(cx, cy, Math.PI * 0.82 + (Math.random() - 0.5) * 0.22);

      for (let i = 0; i < 14; i++) {
        const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.2;
        const spd = 1.3 + Math.random() * 2.8;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 1.0 + Math.random() * 1.2,
          alpha: 0.9,
          color: i % 3 === 0 ? "#7DE2C3" : "#F5F3EE",
        });
      }
    };

    const initTimer = window.setTimeout(() => spawnShootingStar(), 450);

    const onMeteorShowerEvent = () => {
      for (let i = 0; i < 7; i++) {
        window.setTimeout(() => {
          spawnShootingStar(
            Math.random() * width * 0.78 + width * 0.06,
            Math.random() * height * 0.3
          );
        }, i * 145);
      }
    };

    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active =
        pointer.x >= 0 &&
        pointer.y >= 0 &&
        pointer.x <= rect.width &&
        pointer.y <= rect.height;
    };

    const onLeave = () => {
      pointer.active = false;
    };

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("a, button, input, form, select, textarea")) {
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      if (cx >= 0 && cy >= 0 && cx <= rect.width && cy <= rect.height) {
        spawnBurst(cx, cy);
      }
    };

    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mouseleave", onLeave);
    window.addEventListener("click", onClick);
    window.addEventListener("skillswap:meteor-shower", onMeteorShowerEvent);

    let tick = 0;
    let nextAutoMeteorTick = 85;
    let raf = 0;

    const render = () => {
      raf = requestAnimationFrame(render);
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      if (tick >= nextAutoMeteorTick) {
        spawnShootingStar();
        nextAutoMeteorTick = tick + 90 + Math.floor(Math.random() * 100);
      }

      const parallaxX = pointer.active ? (pointer.x - width / 2) * 0.014 : 0;
      const parallaxY = pointer.active ? (pointer.y - height / 2) * 0.014 : 0;

      // 1. Twinkling Starfield on pure jet-black sky
      for (const s of stars) {
        const twinkle = 0.52 + 0.48 * Math.sin(tick * s.speed + s.phase);
        const sx = (s.x - parallaxX * (s.r * 0.65) + width) % width;
        const sy = (s.y - parallaxY * (s.r * 0.65) + height) % height;
        const alpha = (s.baseAlpha * twinkle).toFixed(3);
        ctx.fillStyle = s.warm
          ? `rgba(245, 243, 238, ${alpha})`
          : `rgba(125, 226, 195, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();

        // Subtle cursor glint when pointer passes close to a star
        if (pointer.active) {
          const d = Math.hypot(sx - pointer.x, sy - pointer.y);
          if (d < 90) {
            const boost = (1 - d / 90) * 0.45;
            ctx.fillStyle = `rgba(255, 255, 255, ${boost.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, s.r + 1.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 2. Shooting Stars / Meteors
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const st = shootingStars[i];
        st.x += st.vx;
        st.y += st.vy;
        st.alpha -= 0.015;

        const norm = Math.hypot(st.vx, st.vy) || 1;
        const tailX = st.x - (st.vx / norm) * st.length;
        const tailY = st.y - (st.vy / norm) * st.length;

        const grad = ctx.createLinearGradient(st.x, st.y, tailX, tailY);
        grad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, st.alpha)})`);
        grad.addColorStop(
          0.3,
          st.emerald
            ? `rgba(125, 226, 195, ${st.alpha * 0.85})`
            : `rgba(245, 243, 238, ${st.alpha * 0.72})`
        );
        grad.addColorStop(1, "rgba(8, 8, 10, 0)");

        ctx.strokeStyle = grad;
        ctx.lineWidth = st.thickness;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 255, 255, ${st.alpha})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.thickness * 1.1, 0, Math.PI * 2);
        ctx.fill();

        if (tick % 2 === 0 && st.alpha > 0.25) {
          sparks.push({
            x: st.x,
            y: st.y,
            vx: -st.vx * 0.07 + (Math.random() - 0.5) * 0.6,
            vy: -st.vy * 0.07 + (Math.random() - 0.5) * 0.6,
            r: 0.85,
            alpha: 0.7 * st.alpha,
            color: st.emerald ? "#7DE2C3" : "#F5F3EE",
          });
        }

        if (st.alpha <= 0 || st.x < -200 || st.x > width + 200 || st.y > height + 200) {
          shootingStars.splice(i, 1);
        }
      }

      // 3. Stardust Embers & Click Ripples
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.97;
        sp.vy *= 0.97;
        sp.alpha *= 0.94;
        ctx.globalAlpha = Math.max(0, sp.alpha);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (sp.alpha < 0.04) sparks.splice(i, 1);
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 3.0;
        rp.alpha *= 0.945;
        ctx.strokeStyle = `rgba(245, 243, 238, ${rp.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        if (rp.alpha < 0.025) ripples.splice(i, 1);
      }
    };

    render();

    return () => {
      clearTimeout(initTimer);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("click", onClick);
      window.removeEventListener("skillswap:meteor-shower", onMeteorShowerEvent);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`block w-full h-full ${className}`}
      aria-hidden="true"
    />
  );
}
