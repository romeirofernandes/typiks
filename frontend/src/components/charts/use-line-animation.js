import { useMotionTemplate, useSpring } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const SPRING_CONFIG = { stiffness: 180, damping: 28 };

const INACTIVE_SEGMENT = { startLength: 0, segmentLength: 0, isActive: false };

// Binary search to find path length at a given X coordinate
function findPathLengthAtX(path, pathLength, targetX) {
  if (!path || pathLength === 0) {
    return 0;
  }
  let low = 0;
  let high = pathLength;
  const tolerance = 0.5;

  while (high - low > tolerance) {
    const mid = (low + high) / 2;
    const point = path.getPointAtLength(mid);
    if (point.x < targetX) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return (low + high) / 2;
}

function segmentBetween(findLengthAtX, startX, endX) {
  const startLength = findLengthAtX(startX);
  const endLength = findLengthAtX(endX);
  return {
    startLength,
    segmentLength: endLength - startLength,
    isActive: true,
  };
}

// Calculate segment bounds for highlight from either selection or hover
function computeSegmentBounds({
  path,
  pathLength,
  selection,
  tooltipData,
  data,
  xScale,
  xAccessor,
  findLengthAtX,
}) {
  if (!path || pathLength === 0) {
    return INACTIVE_SEGMENT;
  }

  // Selection takes priority over hover
  if (selection?.active) {
    return segmentBetween(findLengthAtX, selection.startX, selection.endX);
  }

  if (!tooltipData) {
    return INACTIVE_SEGMENT;
  }

  const idx = tooltipData.index;
  const startIdx = Math.max(0, idx - 1);
  const endIdx = Math.min(data.length - 1, idx + 1);

  const startPoint = data[startIdx];
  const endPoint = data[endIdx];
  if (!(startPoint && endPoint)) {
    return INACTIVE_SEGMENT;
  }

  const startX = xScale(xAccessor(startPoint)) ?? 0;
  const endX = xScale(xAccessor(endPoint)) ?? 0;

  return segmentBetween(findLengthAtX, startX, endX);
}

// Measures the rendered path and drives the grow-in clip animation
export function useLineGrowAnimation({ animate, innerWidth, isLoaded }) {
  const pathRef = useRef(null);
  const [pathLength, setPathLength] = useState(0);
  const [clipWidth, setClipWidth] = useState(0);

  // Measure path length and trigger animation
  useEffect(() => {
    if (pathRef.current && animate) {
      const len = pathRef.current.getTotalLength();
      if (len > 0) {
        setPathLength(len);
        if (!isLoaded) {
          requestAnimationFrame(() => {
            setClipWidth(innerWidth);
          });
        }
      }
    }
  }, [animate, innerWidth, isLoaded]);

  return { pathRef, pathLength, clipWidth };
}

// Springs the highlighted segment toward the hovered/selected range
export function useLineHighlight({
  pathRef,
  pathLength,
  selection,
  tooltipData,
  data,
  xScale,
  xAccessor,
}) {
  const findLengthAtX = useCallback(
    (targetX) => findPathLengthAtX(pathRef.current, pathLength, targetX),
    [pathRef, pathLength]
  );

  const segmentBounds = useMemo(
    () =>
      computeSegmentBounds({
        path: pathRef.current,
        pathLength,
        selection,
        tooltipData,
        data,
        xScale,
        xAccessor,
        findLengthAtX,
      }),
    [
      pathRef,
      tooltipData,
      selection,
      data,
      xScale,
      pathLength,
      xAccessor,
      findLengthAtX,
    ]
  );

  // Springs for smooth highlight animation (both offset AND segment length)
  const offsetSpring = useSpring(0, SPRING_CONFIG);
  const segmentLengthSpring = useSpring(0, SPRING_CONFIG);

  // Update springs when segment bounds change
  useEffect(() => {
    offsetSpring.set(-segmentBounds.startLength);
    segmentLengthSpring.set(segmentBounds.segmentLength);
  }, [
    segmentBounds.startLength,
    segmentBounds.segmentLength,
    offsetSpring,
    segmentLengthSpring,
  ]);

  // Create animated strokeDasharray using motion template
  const animatedDasharray = useMotionTemplate`${segmentLengthSpring} ${pathLength}`;

  return { animatedDasharray, offsetSpring };
}
