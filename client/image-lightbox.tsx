import type { PluginTimelineItemProps } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Image,
  Modal as RNModal,
  Platform,
  Pressable,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import {
  type WebLightboxPoint,
  type WebLightboxSize,
  attachWebImageLightbox,
  setWebLightboxViewportCursor,
} from "./web";

export interface FanframeImageLightboxProps {
  open: boolean;
  uri: string | null;
  title?: string;
  contentSize?: { width: number; height: number } | null;
  theme: PluginTimelineItemProps["theme"];
  layout: PluginTimelineItemProps["layout"];
  onClose(): void;
}

interface ViewportTransform {
  scale: number;
  x: number;
  y: number;
}

interface FitOptions {
  padding?: number;
  maxWidth?: number;
  maxHeight?: number;
}

interface ScaleLimits {
  minScale: number;
  maxScale: number;
}

const FIT_TRANSFORM: ViewportTransform = { scale: 1, x: 0, y: 0 };
const DEFAULT_FALLBACK_SIZE: WebLightboxSize = { width: 300, height: 150 };
const LIGHTBOX_FIT: FitOptions = { padding: 16, maxWidth: 960, maxHeight: 640 };
const SCALE_LIMITS: ScaleLimits = { minScale: 1, maxScale: 8 };

function clampScale(scale: number, limits: ScaleLimits): number {
  return Math.min(limits.maxScale, Math.max(limits.minScale, scale));
}

function clampOffset(value: number, limit: number): number {
  return limit === 0 ? 0 : Math.min(limit, Math.max(-limit, value));
}

function fitContentSize(
  content: WebLightboxSize,
  viewport: WebLightboxSize,
  options: FitOptions = {},
): WebLightboxSize {
  const padding = options.padding ?? 0;
  const availW = Math.max(
    0,
    Math.min(viewport.width - 2 * padding, options.maxWidth ?? Number.POSITIVE_INFINITY),
  );
  const availH = Math.max(
    0,
    Math.min(viewport.height - 2 * padding, options.maxHeight ?? Number.POSITIVE_INFINITY),
  );
  if (content.width <= 0 || content.height <= 0 || availW <= 0 || availH <= 0) {
    return { width: 0, height: 0 };
  }
  const factor = Math.min(availW / content.width, availH / content.height);
  return {
    width: content.width * factor,
    height: content.height * factor,
  };
}

function clampTransform(
  transform: ViewportTransform,
  fittedContent: WebLightboxSize,
  viewport: WebLightboxSize,
  limits: ScaleLimits,
): ViewportTransform {
  const scale = clampScale(transform.scale, limits);
  const maxX = Math.max(0, (fittedContent.width * scale - viewport.width) / 2);
  const maxY = Math.max(0, (fittedContent.height * scale - viewport.height) / 2);
  return {
    scale,
    x: clampOffset(transform.x, maxX),
    y: clampOffset(transform.y, maxY),
  };
}

function zoomContentAtPoint(input: {
  transform: ViewportTransform;
  scale: number;
  focalPoint: WebLightboxPoint;
  fittedContent: WebLightboxSize;
  viewport: WebLightboxSize;
  limits: ScaleLimits;
}): ViewportTransform {
  const nextScale = clampScale(input.scale, input.limits);
  const centerX = input.viewport.width / 2;
  const centerY = input.viewport.height / 2;
  const contentX = (input.focalPoint.x - centerX - input.transform.x) / input.transform.scale;
  const contentY = (input.focalPoint.y - centerY - input.transform.y) / input.transform.scale;
  return clampTransform(
    {
      scale: nextScale,
      x: input.focalPoint.x - centerX - contentX * nextScale,
      y: input.focalPoint.y - centerY - contentY * nextScale,
    },
    input.fittedContent,
    input.viewport,
    input.limits,
  );
}

function panContent(input: {
  transform: ViewportTransform;
  delta: WebLightboxPoint;
  fittedContent: WebLightboxSize;
  viewport: WebLightboxSize;
  limits: ScaleLimits;
}): ViewportTransform {
  return clampTransform(
    {
      ...input.transform,
      x: input.transform.x + input.delta.x,
      y: input.transform.y + input.delta.y,
    },
    input.fittedContent,
    input.viewport,
    input.limits,
  );
}

function isPointInsideTransformedContent(input: {
  point: WebLightboxPoint;
  transform: ViewportTransform;
  fittedContent: WebLightboxSize;
  viewport: WebLightboxSize;
}): boolean {
  const centerX = input.viewport.width / 2 + input.transform.x;
  const centerY = input.viewport.height / 2 + input.transform.y;
  const halfW = (input.fittedContent.width * input.transform.scale) / 2;
  const halfH = (input.fittedContent.height * input.transform.scale) / 2;
  return (
    input.point.x >= centerX - halfW &&
    input.point.x <= centerX + halfW &&
    input.point.y >= centerY - halfH &&
    input.point.y <= centerY + halfH
  );
}

interface ToolbarButtonProps {
  icon: "ZoomIn" | "ZoomOut" | "Scan" | "X";
  label: string;
  disabled?: boolean;
  compact: boolean;
  theme: PluginTimelineItemProps["theme"];
  testID?: string;
  onPress(): void;
}

function LightboxToolbarButton({
  icon,
  label,
  disabled = false,
  compact,
  theme,
  testID,
  onPress,
}: ToolbarButtonProps) {
  const c = theme.colors;
  const [hovered, setHovered] = useState(false);
  const size = compact ? 32 : 20;
  const glyphSize = compact ? 16 : 13;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={compact ? 6 : 4}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPress={onPress}
      style={({ pressed }) => ({
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: !disabled && (hovered || pressed) ? c.surface1 : c.surface2,
        opacity: disabled ? 0.5 : 1,
      })}
    >
      <Icon
        name={icon}
        size={glyphSize}
        color={!disabled && hovered ? c.foreground : c.foregroundMuted}
      />
    </Pressable>
  );
}

export function FanframeImageLightbox({
  open,
  uri,
  title,
  contentSize,
  theme,
  layout,
  onClose,
}: FanframeImageLightboxProps) {
  const c = theme.colors;
  const compact = layout.compact;
  const isWeb = Platform.OS === "web";
  const visible = open && Boolean(uri);

  const validContentSize = useMemo<WebLightboxSize | null>(() => {
    if (contentSize && contentSize.width > 0 && contentSize.height > 0) {
      return { width: contentSize.width, height: contentSize.height };
    }
    return null;
  }, [contentSize]);

  const [measured, setMeasured] = useState<{ uri: string; size: WebLightboxSize } | null>(null);
  const [loadedUri, setLoadedUri] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [viewport, setViewport] = useState<WebLightboxSize | null>(null);
  const [transform, setTransform] = useState<ViewportTransform>(FIT_TRANSFORM);
  const [dragging, setDragging] = useState(false);

  const [viewportHost, setViewportHost] = useState<unknown>(null);
  const transformRef = useRef<ViewportTransform>(FIT_TRANSFORM);
  const dragStartTransformRef = useRef<ViewportTransform>(FIT_TRANSFORM);
  const viewportRef = useRef<WebLightboxSize | null>(null);
  const fittedRef = useRef<WebLightboxSize | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const resolvedSize = validContentSize ?? (uri && measured?.uri === uri ? measured.size : null);
  const fittedContent = useMemo<WebLightboxSize | null>(() => {
    if (!resolvedSize || !viewport) return null;
    return fitContentSize(resolvedSize, viewport, LIGHTBOX_FIT);
  }, [resolvedSize, viewport]);

  viewportRef.current = viewport;
  fittedRef.current = fittedContent;

  const commitTransform = useCallback((next: ViewportTransform) => {
    transformRef.current = next;
    setTransform(next);
  }, []);

  const resetTransform = useCallback(() => {
    commitTransform(FIT_TRANSFORM);
  }, [commitTransform]);

  // Reset error & transform when opening or switching image.
  useEffect(() => {
    if (!visible) return;
    setLoadFailed(false);
    resetTransform();
  }, [visible, uri, resetTransform]);

  // Measure natural dimensions when not provided by caller.
  useEffect(() => {
    if (!visible || !uri || validContentSize) return;
    let cancelled = false;
    Image.getSize(
      uri,
      (width, height) => {
        if (cancelled) return;
        setMeasured({
          uri,
          size: width > 0 && height > 0 ? { width, height } : DEFAULT_FALLBACK_SIZE,
        });
      },
      () => {
        if (!cancelled) setLoadFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [visible, uri, validContentSize]);

  // Reset transform when image dimensions or viewport dimensions change.
  useEffect(() => {
    if (!visible) return;
    resetTransform();
  }, [visible, resolvedSize?.width, resolvedSize?.height, viewport?.width, viewport?.height, resetTransform]);

  // Attach web wheel, pointer drag/pinch, click-outside, dblclick, ResizeObserver, and Escape handlers.
  useEffect(() => {
    if (!visible || !isWeb || !viewportHost) return;
    return attachWebImageLightbox(viewportHost, {
      onResize: (size) => {
        setViewport((prev) =>
          prev && prev.width === size.width && prev.height === size.height ? prev : size,
        );
      },
      onWheelZoom: (factor, focalPoint) => {
        const fitted = fittedRef.current;
        const vp = viewportRef.current;
        if (!fitted || !vp) return;
        commitTransform(
          zoomContentAtPoint({
            transform: transformRef.current,
            scale: transformRef.current.scale * factor,
            focalPoint,
            fittedContent: fitted,
            viewport: vp,
            limits: SCALE_LIMITS,
          }),
        );
      },
      onPanStart: () => {
        dragStartTransformRef.current = transformRef.current;
        return transformRef.current.scale > 1;
      },
      onPanMove: (delta) => {
        const fitted = fittedRef.current;
        const vp = viewportRef.current;
        if (!fitted || !vp) return;
        commitTransform(
          panContent({
            transform: dragStartTransformRef.current,
            delta,
            fittedContent: fitted,
            viewport: vp,
            limits: SCALE_LIMITS,
          }),
        );
      },
      onPanEnd: () => {
        dragStartTransformRef.current = transformRef.current;
      },
      onPinchUpdate: (scaleFactor, panDelta, focalPoint) => {
        const fitted = fittedRef.current;
        const vp = viewportRef.current;
        if (!fitted || !vp) return;
        const panned = panContent({
          transform: transformRef.current,
          delta: panDelta,
          fittedContent: fitted,
          viewport: vp,
          limits: SCALE_LIMITS,
        });
        commitTransform(
          zoomContentAtPoint({
            transform: panned,
            scale: panned.scale * scaleFactor,
            focalPoint,
            fittedContent: fitted,
            viewport: vp,
            limits: SCALE_LIMITS,
          }),
        );
      },
      onClick: (point, wasDragging) => {
        if (wasDragging) return;
        const fitted = fittedRef.current;
        const vp = viewportRef.current;
        if (!fitted || !vp) {
          onCloseRef.current();
          return;
        }
        const inside = isPointInsideTransformedContent({
          point,
          transform: transformRef.current,
          fittedContent: fitted,
          viewport: vp,
        });
        if (!inside) onCloseRef.current();
      },
      onDoubleClick: () => {
        resetTransform();
      },
      onEscape: () => {
        onCloseRef.current();
      },
      onDraggingChange: setDragging,
    });
  }, [visible, isWeb, viewportHost, commitTransform, resetTransform]);

  // Keep viewport cursor synced with zoom & drag state (grab / grabbing / default).
  useEffect(() => {
    if (!visible || !isWeb || !viewportHost) return;
    const cursor = transform.scale > 1 ? (dragging ? "grabbing" : "grab") : "default";
    setWebLightboxViewportCursor(viewportHost, cursor);
  }, [visible, isWeb, viewportHost, transform.scale, dragging]);

  const zoomAtCenter = useCallback(
    (factor: number) => {
      const fitted = fittedRef.current;
      const vp = viewportRef.current;
      if (!fitted || !vp) return;
      commitTransform(
        zoomContentAtPoint({
          transform: transformRef.current,
          scale: transformRef.current.scale * factor,
          focalPoint: { x: vp.width / 2, y: vp.height / 2 },
          fittedContent: fitted,
          viewport: vp,
          limits: SCALE_LIMITS,
        }),
      );
    },
    [commitTransform],
  );

  const handleZoomIn = useCallback(() => zoomAtCenter(1.25), [zoomAtCenter]);
  const handleZoomOut = useCallback(() => zoomAtCenter(0.8), [zoomAtCenter]);

  const handleNativeLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (isWeb) return;
      const { width, height } = event.nativeEvent.layout;
      if (width > 0 && height > 0) {
        setViewport((prev) =>
          prev && prev.width === width && prev.height === height ? prev : { width, height },
        );
      }
    },
    [isWeb],
  );

  if (!visible || !uri) return null;

  const isImageReady = Boolean(fittedContent && fittedContent.width > 0 && fittedContent.height > 0);
  const imageHiddenUntilLoaded = loadedUri !== uri;

  return (
    <RNModal
      transparent
      animationType="fade"
      statusBarTranslucent
      visible={visible}
      onRequestClose={onClose}
    >
      <View
        testID="fanframe-image-lightbox-root"
        style={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          position: "relative",
        }}
      >
        {/* Paseo-matched 90% dark backdrop */}
        <Pressable
          testID="fanframe-image-lightbox-backdrop"
          accessibilityRole="button"
          accessibilityLabel="关闭图片预览"
          onPress={onClose}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.9)",
          }}
        />

        {/* Zoomable image viewport */}
        <View
          ref={setViewportHost as never}
          testID="fanframe-image-lightbox-viewport"
          pointerEvents={isWeb ? "auto" : "box-none"}
          onLayout={handleNativeLayout}
          accessibilityLabel={title ? `预览图片 ${title}` : "图片预览"}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          {loadFailed ? (
            <Text style={{ color: c.foregroundMuted, fontSize: 13 }}>无法加载图片</Text>
          ) : isImageReady && fittedContent ? (
            <View
              pointerEvents="none"
              style={{
                width: fittedContent.width,
                height: fittedContent.height,
                flexShrink: 0,
                opacity: imageHiddenUntilLoaded ? 0 : 1,
                transform: [
                  { translateX: transform.x },
                  { translateY: transform.y },
                  { scale: transform.scale },
                ],
              }}
            >
              <Image
                testID="fanframe-image-lightbox-image"
                source={{ uri }}
                fadeDuration={0}
                resizeMode="contain"
                onLoad={() => setLoadedUri(uri)}
                onError={() => setLoadFailed(true)}
                style={{ width: "100%", height: "100%" }}
              />
            </View>
          ) : null}
        </View>

        {/* Paseo-matched top-right floating toolbar (ZoomIn, ZoomOut, Reset, Close) */}
        <View
          testID="fanframe-image-lightbox-toolbar"
          pointerEvents="box-none"
          style={{
            position: "absolute",
            top: compact ? 12 : 8,
            right: compact ? 12 : 8,
            zIndex: 2,
            flexDirection: "row",
            gap: 4,
          }}
        >
          <LightboxToolbarButton
            testID="fanframe-image-lightbox-zoom-in"
            icon="ZoomIn"
            label="放大"
            disabled={loadFailed || transform.scale >= SCALE_LIMITS.maxScale}
            compact={compact}
            theme={theme}
            onPress={handleZoomIn}
          />
          <LightboxToolbarButton
            testID="fanframe-image-lightbox-zoom-out"
            icon="ZoomOut"
            label="缩小"
            disabled={loadFailed || transform.scale <= SCALE_LIMITS.minScale}
            compact={compact}
            theme={theme}
            onPress={handleZoomOut}
          />
          <LightboxToolbarButton
            testID="fanframe-image-lightbox-reset"
            icon="Scan"
            label="重置视图"
            disabled={loadFailed || transform.scale === 1}
            compact={compact}
            theme={theme}
            onPress={resetTransform}
          />
          <LightboxToolbarButton
            testID="fanframe-image-lightbox-close"
            icon="X"
            label="关闭图片"
            compact={compact}
            theme={theme}
            onPress={onClose}
          />
        </View>
      </View>
    </RNModal>
  );
}
