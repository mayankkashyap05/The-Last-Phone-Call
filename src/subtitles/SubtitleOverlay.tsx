import React from "react";
import { SUBTITLES } from "./subtitleData";
import { clamp } from "../utils/math";

interface SubtitleOverlayProps {
  frame: number;
  width: number;
}

/**
 * Subtle, film-grade Hindi/Hinglish subtitle system.
 * - Bold white typography with crisp dark shadow/outline
 * - Selective warm amber-yellow (#ffd452) emphasis for pivotal suspense words
 * - Clean safe-area positioning above Instagram Reels / YouTube Shorts bottom UI (~19% from bottom)
 * - Unobtrusive scale so subtitles support rather than dominate the 3D cinematography
 */
export const SubtitleOverlay: React.FC<SubtitleOverlayProps> = ({ frame, width }) => {
  const active = SUBTITLES.find((s) => frame >= s.startFrame - 2 && frame <= s.endFrame + 4);
  if (!active) return null;

  const fadeIn = clamp((frame - (active.startFrame - 2)) / 5, 0, 1);
  const fadeOut = clamp((active.endFrame + 4 - frame) / 5, 0, 1);
  const opacity = Math.min(fadeIn, fadeOut);
  const scaleFactor = width / 1080;

  const words = active.text.split(" ");
  const emphSet = new Set(active.emphasis.map((w) => w.toLowerCase()));

  const isPhone = active.speaker === "phone";
  const isPossessed = active.speaker === "aarav_possessed";

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: `${Math.round(355 * scaleFactor)}px`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        paddingLeft: `${Math.round(76 * scaleFactor)}px`,
        paddingRight: `${Math.round(76 * scaleFactor)}px`,
        pointerEvents: "none",
        opacity,
        transform: `translateY(${(1 - fadeIn) * 6 * scaleFactor}px)`,
      }}
    >
      {(isPhone || isPossessed) && (
        <div
          style={{
            fontSize: `${Math.round(19 * scaleFactor)}px`,
            fontWeight: 700,
            letterSpacing: `${2.4 * scaleFactor}px`,
            textTransform: "uppercase",
            color: isPhone ? "#7cdaf7" : "#ffb85c",
            marginBottom: `${Math.round(8 * scaleFactor)}px`,
            fontFamily: "system-ui, -apple-system, 'Noto Sans', sans-serif",
            textShadow: `0 ${2 * scaleFactor}px ${8 * scaleFactor}px rgba(0,0,0,0.95)`,
          }}
        >
          {isPhone ? "CALLER · MY NUMBER" : "AARAV"}
        </div>
      )}
      <div
        style={{
          background: "rgba(5, 8, 12, 0.56)",
          borderRadius: `${Math.round(10 * scaleFactor)}px`,
          padding: `${Math.round(10 * scaleFactor)}px ${Math.round(22 * scaleFactor)}px`,
          textAlign: "center",
          lineHeight: 1.32,
          fontSize: `${Math.round(39 * scaleFactor)}px`,
          fontWeight: 800,
          fontStyle: isPhone ? "italic" : "normal",
          fontFamily: "'Noto Sans', 'DejaVu Sans', system-ui, sans-serif",
          letterSpacing: `${0.3 * scaleFactor}px`,
          textShadow: [
            `0 ${2 * scaleFactor}px ${4 * scaleFactor}px rgba(0,0,0,0.98)`,
            `0 0 ${14 * scaleFactor}px rgba(0,0,0,0.92)`,
            `${1.5 * scaleFactor}px ${1.5 * scaleFactor}px 0 rgba(0,0,0,0.95)`,
            `${-1.5 * scaleFactor}px ${-1.5 * scaleFactor}px 0 rgba(0,0,0,0.95)`,
            `${1.5 * scaleFactor}px ${-1.5 * scaleFactor}px 0 rgba(0,0,0,0.95)`,
            `${-1.5 * scaleFactor}px ${1.5 * scaleFactor}px 0 rgba(0,0,0,0.95)`,
          ].join(", "),
        }}
      >
        {words.map((word, idx) => {
          const clean = word.toLowerCase();
          const isEmph = emphSet.has(clean);
          return (
            <span
              key={idx}
              style={{
                color: isEmph
                  ? "#ffd452"
                  : isPhone
                  ? "#dff4ff"
                  : "#f8fafc",
              }}
            >
              {word}
              {idx < words.length - 1 ? " " : ""}
            </span>
          );
        })}
      </div>
    </div>
  );
};
