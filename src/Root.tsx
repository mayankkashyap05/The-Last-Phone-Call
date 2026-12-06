import React from "react";
import { Composition, Still } from "remotion";
import { Film } from "./Film";
import { FPS, HEIGHT, TOTAL_FRAMES, WIDTH } from "./environments/constants";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* Full 1080x1920 9:16 30fps 60-second master composition (1800 frames) */}
      <Composition
        id="TheLastPhoneCall"
        component={Film}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{
          hideSubtitles: false,
          posterOverlay: false,
        }}
      />

      {/* Preview 540x960 composition for rapid QA & preview.mp4 */}
      <Composition
        id="TheLastPhoneCallPreview"
        component={Film}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={540}
        height={960}
        defaultProps={{
          hideSubtitles: false,
          posterOverlay: false,
        }}
      />

      {/* Clean 720x1280 production tier (fast software WebGL option) */}
      <Composition
        id="TheLastPhoneCallHD"
        component={Film}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={720}
        height={1280}
        defaultProps={{
          hideSubtitles: false,
          posterOverlay: false,
        }}
      />

      {/* Vertical 1080x1920 cinematic movie poster still (Scene 07 iconic moving shadow reveal!) */}
      <Still
        id="ThumbnailPoster"
        component={Film}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{
          overrideFrame: 1020,
          hideSubtitles: true,
          posterOverlay: true,
        }}
      />
    </>
  );
};
