import React from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame} from 'remotion';
import {Video} from '@remotion/media';
import {BaselineText, ease} from '../common';

const SRC = staticFile('clip.mp4');

// Picture in picture: 480x270 with a 48 px margin from the bottom right corner.
const PIP = {left: 1920 - 48 - 480, top: 1080 - 48 - 270, width: 480, height: 270};

export const Footage: React.FC = () => {
  const f = useCurrentFrame();
  // The lower third slides in from x -800 to x 64.
  const lowerThirdX = -800 + 864 * ease((f - 15) / 24);

  return (
    <AbsoluteFill style={{backgroundColor: '#000000'}}>
      <Video src={SRC} muted style={{width: 1920, height: 1080}} />
      <div
        style={{
          position: 'absolute',
          ...PIP,
          borderRadius: 20,
          overflow: 'hidden',
          boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
        }}
      >
        <Video src={SRC} muted trimBefore={60} from={0} durationInFrames={240} style={{width: 480, height: 270}} />
        <Video src={SRC} muted from={240} durationInFrames={60} style={{width: 480, height: 270}} />
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: 480,
            height: 270,
            borderRadius: 20,
            border: '4px solid #FFFFFF',
            boxSizing: 'border-box',
          }}
        />
      </div>
      <div
        style={{
          position: 'absolute',
          left: lowerThirdX,
          top: 886,
          width: 760,
          height: 130,
          borderRadius: 16,
          backgroundColor: 'rgba(11,16,32,0.85)',
        }}
      >
        <BaselineText size={48} weight={700} color="#F8FAFC" baseline={60} x={32} width={696} align="left">
          Picture in picture
        </BaselineText>
        <BaselineText size={30} weight={400} color="#94A3B8" baseline={104} x={32} width={696} align="left">
          {`frame ${String(f).padStart(3, '0')}`}
        </BaselineText>
      </div>
    </AbsoluteFill>
  );
};
