import { curveNatural } from "@visx/curve";
import { LinePath } from "@visx/shape";

import { m } from "framer-motion";
import { useCallback, useMemo } from "react";
import { chartCssVars } from "./chart-context";
import { useChart } from "./use-chart";
import { useLineGrowAnimation, useLineHighlight } from "./use-line-animation";

const EASING = "cubic-bezier(0.85, 0, 0.15, 1)";

// Gradient definition for fading edges
function FadeEdgesGradient({ gradientId, stroke }) {
  return (
    <defs>
      <linearGradient id={gradientId} x1="0%" x2="100%" y1="0%" y2="0%">
        <stop offset="0%" style={{ stopColor: stroke, stopOpacity: 0 }} />
        <stop offset="15%" style={{ stopColor: stroke, stopOpacity: 1 }} />
        <stop offset="85%" style={{ stopColor: stroke, stopOpacity: 1 }} />
        <stop offset="100%" style={{ stopColor: stroke, stopOpacity: 0 }} />
      </linearGradient>
    </defs>
  );
}

// Clip path for grow animation - unique per line
function GrowClipPath({
  dataKey,
  innerHeight,
  innerWidth,
  isLoaded,
  clipWidth,
  animationDuration,
}) {
  return (
    <defs>
      <clipPath id={`grow-clip-${dataKey}`}>
        <rect
          height={innerHeight + 20}
          style={{
            transition:
              !isLoaded && clipWidth > 0
                ? `width ${animationDuration}ms ${EASING}`
                : "none",
          }}
          width={isLoaded ? innerWidth : clipWidth}
          x={0}
          y={0} />
      </clipPath>
    </defs>
  );
}

// Highlight segment on hover
function HighlightSegment({
  d,
  stroke,
  strokeWidth,
  animatedDasharray,
  offsetSpring,
}) {
  return (
    <m.path
      animate={{ opacity: 1 }}
      d={d}
      exit={{ opacity: 0 }}
      fill="none"
      initial={{ opacity: 0 }}
      stroke={stroke}
      strokeLinecap="round"
      strokeWidth={strokeWidth}
      style={{
        strokeDasharray: animatedDasharray,
        strokeDashoffset: offsetSpring,
      }}
      transition={{ duration: 0.4, ease: "easeInOut" }} />
  );
}

export function Line({
  dataKey,
  stroke = chartCssVars.linePrimary,
  strokeWidth = 2.5,
  curve = curveNatural,
  animate = true,
  fadeEdges = true,
  showHighlight = true
}) {
  const {
    data,
    xScale,
    yScale,
    innerHeight,
    innerWidth,
    tooltipData,
    selection,
    isLoaded,
    animationDuration,
    xAccessor,
  } = useChart();

  const { pathRef, pathLength, clipWidth } = useLineGrowAnimation({
    animate,
    innerWidth,
    isLoaded,
  });

  // Unique gradient ID for this line
  const gradientId = useMemo(
    () => `line-gradient-${dataKey}-${Math.random().toString(36).slice(2, 9)}`,
    [dataKey]
  );

  const { animatedDasharray, offsetSpring } = useLineHighlight({
    pathRef,
    pathLength,
    selection,
    tooltipData,
    data,
    xScale,
    xAccessor,
  });

  // Get y value for a data point
  const getY = useCallback((d) => {
    const value = d[dataKey];
    return typeof value === "number" ? (yScale(value) ?? 0) : 0;
  }, [dataKey, yScale]);

  const isHovering = tooltipData !== null || selection?.active === true;
  const showSegment = showHighlight && isHovering && isLoaded && pathRef.current;

  return (
    <>
      {fadeEdges && <FadeEdgesGradient gradientId={gradientId} stroke={stroke} />}
      {animate && (
        <GrowClipPath
          animationDuration={animationDuration}
          clipWidth={clipWidth}
          dataKey={dataKey}
          innerHeight={innerHeight}
          innerWidth={innerWidth}
          isLoaded={isLoaded} />
      )}
      {/* Main line with clip path */}
      <g clipPath={animate ? `url(#grow-clip-${dataKey})` : undefined}>
        <m.g
          animate={{ opacity: isHovering && showHighlight ? 0.3 : 1 }}
          initial={{ opacity: 1 }}
          transition={{ duration: 0.4, ease: "easeInOut" }}>
          <LinePath
            curve={curve}
            data={data}
            innerRef={pathRef}
            stroke={fadeEdges ? `url(#${gradientId})` : stroke}
            strokeLinecap="round"
            strokeWidth={strokeWidth}
            x={(d) => xScale(xAccessor(d)) ?? 0}
            y={getY} />
        </m.g>
      </g>
      {showSegment && (
        <HighlightSegment
          animatedDasharray={animatedDasharray}
          d={pathRef.current.getAttribute("d") || ""}
          offsetSpring={offsetSpring}
          stroke={stroke}
          strokeWidth={strokeWidth} />
      )}
    </>
  );
}

Line.displayName = "Line";

export default Line;
