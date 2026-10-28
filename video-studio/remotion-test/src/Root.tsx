import React from 'react';
import {Composition, AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig, spring} from 'remotion';

const Hello: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame, fps});
  const opacity = interpolate(frame, [0, 20], [0, 1], {extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{background: 'linear-gradient(135deg,#1e3a8a,#7c3aed)', justifyContent: 'center', alignItems: 'center'}}>
      <h1 style={{color: 'white', fontSize: 120, fontFamily: 'sans-serif', opacity, transform: `scale(${s})`}}>Remotion works</h1>
    </AbsoluteFill>
  );
};

export const Root: React.FC = () => (
  <Composition id="Hello" component={Hello} durationInFrames={90} fps={30} width={1920} height={1080} />
);
