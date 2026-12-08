import { appStyles } from "../shared/styles/appStyles";
import { loginAnimationStyles } from "./loginAnimationStyles";
import { useEffect, useId, useRef, useSyncExternalStore } from "react";

// Contours from Chris Gannon's Merry Christmas Tree! (dypvKvR on CodePen).
// Effects run locally with SVG and requestAnimationFrame, without embeds or remote scripts.
const contours = [
  "M252.95,447.85s-30.81-21.57,33.89-44.68,46.22-37,33.89-41.6-59.32-11.56-42.37-28.5,114-52.38,81.66-66.25S301.48,256,324.59,237.55,390.84,135.87,395.46,122c4.41-13.24,16.95-18.49,24.65,0s44.68,100.14,67.79,115.55-10.78,21.57-26.19,24.65-20,33.89,33.89,49.3,47.76,40.06,27.73,44.68-63.17,4.62-27.73,32.35,98.6,21.57,61.63,60.09",
  "M207.5,484.1c0,0,58.5-43.1,211.1-3.1s191-16.9,191-16.9",
  "M374.3,502.5c0,0-4.6,20,7.7,29.3c12.3,9.2,40.1,7.7,50.8,0s10.8-23.1,10.8-29.3",
];
const animationQuery = "(min-width: 721px) and (prefers-reduced-motion: no-preference)";
const colors = ["#E8F6F8", "#ACE8F8", "#F6FBFE", "#A2CBDC", "#B74551", "#5DBA72", "#910B28", "#446D39"];
const particleCount = 96;
const animationDuration = 10;
const replayDelay = 3000;
function subscribe(onChange: () => void) {
  const query = window.matchMedia(animationQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
function canPlay() { return window.matchMedia(animationQuery).matches; }
type Particle = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; rotation: number };

export function LoginAnimation({ enabled }: { enabled: boolean }) {
  const motionAllowed = useSyncExternalStore(subscribe, canPlay, () => false);
  const playing = enabled && motionAllowed;
  const glowId = useId();
  const paths = useRef<SVGGElement>(null);
  const star = useRef<SVGGElement>(null);
  const spark = useRef<SVGCircleElement>(null);
  const particleGroup = useRef<SVGGElement>(null);
  useEffect(() => {
    if (!playing || !paths.current || !star.current || !spark.current || !particleGroup.current) return;
    const [treePath, basePath, potPath] = Array.from(paths.current.children) as SVGPathElement[];
    const starElement = star.current;
    const sparkElement = spark.current;
    const treeLength = treePath.getTotalLength();
    const baseLength = basePath.getTotalLength();
    const nodes = Array.from(particleGroup.current.children);
    const particles: (Particle | undefined)[] = Array(particleCount);
    let next = 0;
    let frameId = 0;
    let replayTimer: number | undefined;
    let start: number | undefined;
    let previous = 0;
    let emission = 0;
    const progress = (time: number, offset: number, duration: number) => Math.max(0, Math.min(1, (time - offset) / duration));
    function frame(now: number) {
      start ??= now;
      const elapsed = (now - start) / 1000;
      const delta = Math.min(.05, Math.max(0, elapsed - previous));
      previous = elapsed;
      const treeProgress = progress(elapsed, .2, 4);
      const baseProgress = progress(elapsed, 4.8, 1.4);
      treePath.setAttribute("stroke-dashoffset", String(1 - treeProgress));
      basePath.setAttribute("stroke-dashoffset", String(1 - baseProgress));
      potPath.setAttribute("stroke-dashoffset", String(1 - progress(elapsed, 6.2, .7)));
      const starProgress = progress(elapsed, 2.2, 1.8);
      const scale = starProgress === 1 ? 1 : 1 - Math.exp(-5 * starProgress) * Math.cos(14 * starProgress);
      starElement.setAttribute("transform", `translate(408 66) scale(${scale})`);
      starElement.setAttribute("opacity", String(Math.min(1, starProgress * 3)));
      const drawingTree = elapsed >= .2 && elapsed < 4.2;
      const drawingBase = elapsed >= 4.8 && elapsed < 6.2;
      if (drawingTree || drawingBase) {
        const point = drawingTree ? treePath.getPointAtLength(treeLength * treeProgress) : basePath.getPointAtLength(baseLength * baseProgress);
        sparkElement.setAttribute("cx", String(point.x));
        sparkElement.setAttribute("cy", String(point.y));
        sparkElement.setAttribute("opacity", "1");
        emission += delta * 65;
        while (emission >= 1) {
          particles[next] = { x: point.x, y: point.y, vx: (Math.random() - .5) * 45, vy: -12 - Math.random() * 24, age: 0, life: 1 + Math.random() * 2.5, size: 1 + Math.random() * 2.1, rotation: Math.random() * 360 };
          next = (next + 1) % particleCount;
          emission -= 1;
        }
      } else sparkElement.setAttribute("opacity", "0");
      particles.forEach((particle, i) => {
        if (!particle) return;
        particle.age += delta;
        if (particle.age >= particle.life) {
          nodes[i].setAttribute("opacity", "0");
          particles[i] = undefined;
          return;
        }
        particle.vy += 18 * delta;
        particle.x += particle.vx * delta;
        particle.y += particle.vy * delta;
        particle.rotation += delta * 60;
        const remaining = 1 - particle.age / particle.life;
        const twinkle = .55 + .45 * Math.sin(particle.age * 19 + i);
        nodes[i].setAttribute("transform", `translate(${particle.x} ${particle.y}) rotate(${particle.rotation}) scale(${particle.size * remaining})`);
        nodes[i].setAttribute("opacity", String(remaining * twinkle));
      });
      if (elapsed < animationDuration) {
        frameId = requestAnimationFrame(frame);
      } else {
        particles.fill(undefined);
        nodes.forEach(node => node.setAttribute("opacity", "0"));
        replayTimer = window.setTimeout(() => {
          start = undefined;
          previous = 0;
          emission = 0;
          next = 0;
          frameId = requestAnimationFrame(frame);
        }, replayDelay);
      }
    }
    frameId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(frameId);
      window.clearTimeout(replayTimer);
    };
  }, [playing]);
  return (
    <div className={`${appStyles.workspaceArt} ${loginAnimationStyles.loginAnimation}`} aria-hidden="true">
      <svg className={loginAnimationStyles.loginTreeSvg} viewBox="150 0 500 570" fill="none" focusable="false">
        <defs><radialGradient id={glowId}><stop stopColor="#fff" /><stop offset=".15" stopColor="#c5e9ff" stopOpacity=".8" /><stop offset="1" stopColor="#86cfff" stopOpacity="0" /></radialGradient></defs>
        <g ref={paths} className={loginAnimationStyles.loginTreeContours} stroke="#cb9866" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          {contours.map((d, i) => <path key={i} d={d} pathLength="1" strokeDasharray="1" strokeDashoffset={playing ? 1 : 0} />)}
        </g>
        <g ref={star} className={loginAnimationStyles.loginTreeStar} transform={`translate(408 66) scale(${playing ? 0 : 1})`} opacity={playing ? 0 : 1}>
          <path d="M0-33 10-12 33-9 16 7 20 31 0 20-21 31-16 7-33-9-10-12Z" fill="#c89568" stroke="#fffcf9" strokeWidth="1.2" />
        </g>
        {playing && <>
          <g ref={particleGroup}>{Array.from({ length: particleCount }, (_, i) => <g key={i} opacity="0" fill={colors[i % colors.length]}>
            {i % 4 === 0 ? <path d="m0-2 1 1.4 1.6.4-1 1.2.1 1.7L0 2l-1.7.7.1-1.7-1-1.2 1.6-.4Z" />
              : i % 4 === 1 ? <circle r="1" />
                : i % 4 === 2 ? <path d="M-2 0h4M0-2v4" stroke={colors[i % colors.length]} strokeWidth=".7" />
                  : <path d="M0 2C-4-1-1-3 0-1c1-2 4 0 0 3Z" />}
          </g>)}</g>
          <circle ref={spark} r="32" fill={`url(#${glowId})`} opacity="0" />
        </>}
      </svg>
    </div>
  );
}
