import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {INTER} from '../fonts';
import {INTER_ASCENT, INTER_DESCENT} from '../common';

const CIRCLE_COLOURS = ['#7C3AED', '#38BDF8', '#F472B6', '#FFD23F', '#22C55E', '#F97316', '#6366F1', '#14B8A6'];

const TEXT_SIZE = 220;

export const Effects: React.FC = () => {
  const f = useCurrentFrame();
  const gradientShift = (f * 8) % 2200;

  return (
    <AbsoluteFill style={{backgroundColor: '#05060A'}}>
      {CIRCLE_COLOURS.map((colour, i) => {
        const cx = 960 + 620 * Math.cos(f / 40 + i * 0.785);
        const cy = 540 + 300 * Math.sin(f / 31 + i * 0.785);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: cx - 260,
              top: cy - 260,
              width: 520,
              height: 520,
              borderRadius: 260,
              backgroundColor: colour,
              filter: 'blur(60px)',
              opacity: 0.7,
              mixBlendMode: 'screen',
            }}
          />
        );
      })}
      <div
        style={{
          position: 'absolute',
          left: 960 - 550,
          top: 540 - 230,
          width: 1100,
          height: 460,
          borderRadius: 40,
          backdropFilter: 'blur(24px)',
          backgroundColor: 'rgba(255,255,255,0.1)',
          boxShadow: 'inset 0 0 0 2px rgba(255,255,255,0.25)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          width: 1920,
          top: 620 - TEXT_SIZE * INTER_ASCENT,
          fontSize: TEXT_SIZE,
          lineHeight: `${TEXT_SIZE * (INTER_ASCENT + INTER_DESCENT)}px`,
          fontFamily: 'Inter',
          fontWeight: 700,
          textAlign: 'center',
          color: 'transparent',
          WebkitTextFillColor: 'transparent',
          backgroundImage: 'linear-gradient(90deg, #FFFFFF 0%, #A78BFA 33%, #38BDF8 66%, #FFFFFF 100%)',
          backgroundSize: '2200px 100%',
          backgroundRepeat: 'repeat',
          backgroundPosition: `${-gradientShift}px 0`,
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
          whiteSpace: 'pre',
          fontKerning: 'normal',
          letterSpacing: 0,
          fontFeatureSettings: 'normal',
          fontVariantLigatures: 'none',
        }}
      >
        Effects
      </div>
    </AbsoluteFill>
  );
};
