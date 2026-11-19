import {Composition} from "remotion";
import {ServiceShowcaseVideo, SERVICE_SHOWCASE_FPS, SERVICE_SHOWCASE_HEIGHT, SERVICE_SHOWCASE_ID, SERVICE_SHOWCASE_WIDTH} from "./ServiceShowcaseVideo";

export const RemotionRoot = (): JSX.Element => {
  return (
    <>
      <Composition
        id={SERVICE_SHOWCASE_ID}
        component={ServiceShowcaseVideo}
        durationInFrames={SERVICE_SHOWCASE_FPS * 20}
        fps={SERVICE_SHOWCASE_FPS}
        width={SERVICE_SHOWCASE_WIDTH}
        height={SERVICE_SHOWCASE_HEIGHT}
      />
    </>
  );
};
