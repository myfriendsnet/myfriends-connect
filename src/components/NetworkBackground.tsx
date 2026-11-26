import { useEffect, useRef } from "react";

type Node = {
  x: number;
  y: number;
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  r: number;
};

/**
 * Full-screen living mesh: nodes drift slowly, connect with soft threads and
 * react to the pointer with a magnetic push/pull displacement.
 */
export function NetworkBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let nodes: Node[] = [];
    let raf = 0;
    const pointer = { x: -9999, y: -9999, active: false };

    const build = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const density = Math.round((width * height) / 20000);
      const count = Math.max(40, Math.min(density, 130));
      nodes = Array.from({ length: count }, () => {
        const x = Math.random() * width;
        const y = Math.random() * height;
        return {
          x,
          y,
          ox: x,
          oy: y,
          vx: (Math.random() - 0.5) * 0.18,
          vy: (Math.random() - 0.5) * 0.18,
          r: 1.6 + Math.random() * 2.8,
        };
      });
    };

    const linkDist = () => (width < 640 ? 130 : 170);

    const frame = () => {
      ctx.clearRect(0, 0, width, height);
      const maxLink = linkDist();

      for (const n of nodes) {
        n.ox += n.vx;
        n.oy += n.vy;
        if (n.ox < 0 || n.ox > width) n.vx *= -1;
        if (n.oy < 0 || n.oy > height) n.vy *= -1;

        let tx = n.ox;
        let ty = n.oy;
        if (pointer.active) {
          const dx = n.ox - pointer.x;
          const dy = n.oy - pointer.y;
          const dist = Math.hypot(dx, dy);
          const radius = 220;
          if (dist < radius && dist > 0.001) {
            const force = (1 - dist / radius) ** 2 * 70;
            tx = n.ox + (dx / dist) * force;
            ty = n.oy + (dy / dist) * force;
          }
        }
        n.x += (tx - n.x) * 0.12;
        n.y += (ty - n.y) * 0.12;
      }

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < maxLink) {
            const alpha = (1 - d / maxLink) * 0.22;
            ctx.strokeStyle = `rgba(56, 132, 255, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      for (const n of nodes) {
        const near = pointer.active && Math.hypot(n.x - pointer.x, n.y - pointer.y) < 220;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = near ? "rgba(20, 184, 166, 0.45)" : "rgba(56, 132, 255, 0.30)";
        ctx.fill();
      }

      raf = window.requestAnimationFrame(frame);
    };

    const onMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.active = false;
    };

    build();
    frame();
    window.addEventListener("resize", build);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", build);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 bg-mesh-wash" aria-hidden="true">
      <canvas ref={canvasRef} className="h-full w-full opacity-70" />
    </div>
  );
}
