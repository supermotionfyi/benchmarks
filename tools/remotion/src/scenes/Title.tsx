import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {BaselineText, clamp, ease} from '../common';

export const Title: React.FC = () => {
  const f = useCurrentFrame();
  const scale = 0.6 + 0.4 * ease(f / 20);
  const headingOpacity = clamp((f - 6) / 14);
  const headingShift = 40 * (1 - ease((f - 6) / 20));
  const subOpacity = clamp((f - 16) / 14);
  const barWidth = 600 * clamp(f / 149);

  return (
    <AbsoluteFill style={{backgroundColor: '#0B1020'}}>
      <div
        style={{
          position: 'absolute',
          left: 960 - 110,
          top: 360 - 110,
          width: 220,
          height: 220,
          borderRadius: 36,
          backgroundColor: '#7C3AED',
          transform: `rotate(${f * 1.2}deg) scale(${scale})`,
        }}
      />
      <BaselineText
        size={120}
        weight={700}
        color="#F8FAFC"
        baseline={660 + headingShift}
        x={0}
        width={1920}
        align="center"
        opacity={headingOpacity}
      >
        Hello from code
      </BaselineText>
      <BaselineText
        size={40}
        weight={400}
        color="#94A3B8"
        baseline={740}
        x={0}
        width={1920}
        align="center"
        opacity={subOpacity}
      >
        1920 x 1080, 30 fps
      </BaselineText>
      <div
        style={{
          position: 'absolute',
          left: 660,
          top: 800,
          width: barWidth,
          height: 8,
          borderRadius: 4,
          backgroundColor: '#38BDF8',
        }}
      />
    </AbsoluteFill>
  );
};
