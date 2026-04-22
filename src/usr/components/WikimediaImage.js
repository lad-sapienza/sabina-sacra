import React from "react";

export const NO_IMAGE_URL =
  "https://upload.wikimedia.org/wikipedia/commons/1/14/No_Image_Available.jpg";

export const WIKIMEDIA_PLACEHOLDER =
  'data:image/svg+xml;charset=UTF-8,%3Csvg xmlns="http://www.w3.org/2000/svg" width="80" height="60" viewBox="0 0 80 60"%3E%3Crect width="80" height="60" fill="%23e9ecef"/%3E%3Ctext x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle" fill="%236c757d" font-family="Arial" font-size="11"%3ENo image%3C/text%3E%3C/svg%3E';

function safeDecode(value = "") {
  try {
    return decodeURIComponent(value);
  } catch (error) {
    return value;
  }
}

function stripSizePrefix(filename = "") {
  return filename.replace(/^\d+px-/, "");
}

export function extractWikimediaFileName(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;

  const url = rawUrl.trim();

  const clean = (value) => {
    const withoutQuery = (value || "").split(/[?#]/)[0];
    return stripSizePrefix(safeDecode(withoutQuery));
  };

  if (url.includes("#/media/File:")) {
    return clean(url.split("#/media/File:").pop());
  }

  if (url.includes("/wiki/Special:FilePath/")) {
    return clean(url.split("/wiki/Special:FilePath/").pop());
  }

  if (url.includes("Special:FilePath/")) {
    return clean(url.split("Special:FilePath/").pop());
  }

  if (url.includes("/wiki/File:")) {
    return clean(url.split("/wiki/File:").pop());
  }

  if (url.includes("upload.wikimedia.org/wikipedia/commons/")) {
    const parts = url.split("/").filter(Boolean);
    const lastPart = parts[parts.length - 1];
    return lastPart ? clean(lastPart) : null;
  }

  if (url.includes("File:")) {
    return clean(url.split("File:").pop());
  }

  return null;
}

export function getWikimediaImageUrl(rawUrl, width = 600) {
  const fileName = extractWikimediaFileName(rawUrl);

  if (fileName) {
    const encoded = encodeURIComponent(fileName);
    const widthParam =
      Number.isFinite(width) && width > 0
        ? `?width=${Math.round(width)}`
        : "";
    return `https://commons.wikimedia.org/wiki/Special:FilePath/${encoded}${widthParam}`;
  }

  if (typeof rawUrl === "string" && /^https?:\/\//i.test(rawUrl.trim())) {
    return rawUrl.trim();
  }

  return NO_IMAGE_URL;
}

export function getWikimediaFilePageUrl(rawUrl) {
  const fileName = extractWikimediaFileName(rawUrl);

  if (!fileName) return null;

  return `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(
    fileName
  ).replace(/%20/g, "_")}`;
}

export default function WikimediaImage({
  url,
  alt = "Immagine Wikimedia Commons",
  width = 600,
  fallback = NO_IMAGE_URL,
  containerClassName = "",
  frameClassName = "",
  frameStyle = {},
  imgClassName = "",
  imgStyle = {},
  showSourceLink = false,
  sourceLabel = "Fonte: Wikimedia Commons",
  sourceNote = "(licenza e metadati nella scheda Wikimedia Commons)",
}) {
  const imageUrl = getWikimediaImageUrl(url, width);
  const sourceUrl = getWikimediaFilePageUrl(url);

  const imageNode = (
    <img
      src={imageUrl || fallback}
      alt={alt}
      className={imgClassName}
      style={imgStyle}
      loading="lazy"
      decoding="async"
      onError={(e) => {
        e.currentTarget.onerror = null;
        e.currentTarget.src = fallback;
      }}
    />
  );

  const shouldWrapImage =
    !!frameClassName || (frameStyle && Object.keys(frameStyle).length > 0);

  return (
    <div className={containerClassName}>
      {shouldWrapImage ? (
        <div className={frameClassName} style={frameStyle}>
          {imageNode}
        </div>
      ) : (
        imageNode
      )}

      {showSourceLink && url && sourceUrl && (
        <small className="d-block text-muted mt-2">
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-decoration-none"
          >
            {sourceLabel}
          </a>{" "}
          {sourceNote}
        </small>
      )}
    </div>
  );
}