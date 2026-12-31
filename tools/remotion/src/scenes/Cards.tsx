import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {BaselineText, ease, mix} from '../common';

const CARD_W = 160;
const CARD_H = 140;

const Card: React.FC<{i: number; f: number}> = ({i, f}) => {
  const c = i % 10;
  const r = Math.floor(i / 10);
  const e = ease((f - i / 2) / 18);
  const dx = 6 * Math.cos((f + 3 * i) / 19);
  const dy = 10 * Math.sin((f + 5 * i) / 14) + 60 * (1 - e);
  const rotation = 3.5 * Math.sin((f + 7 * i) / 20);
  const accent = mix('#38BDF8', '#F472B6', 0.5 + 0.5 * Math.sin((f + 9 * i) / 15));
  const number = Math.floor(f * 2.4) + 17 * i;
  const fill = 25 + ((3 * f + 19 * i) % 75);

  return (
    <div
      style={{
        position: 'absolute',
        left: 120 + c * 186.7 - CARD_W / 2,
        top: 110 + r * 172 - CARD_H / 2,
        width: CARD_W,
        height: CARD_H,
        borderRadius: 18,
        backgroundColor: '#0F172A',
        boxShadow: '0 14px 28px rgba(0,0,0,0.5), inset 0 0 0 1px #334155',
        transform: `translate(${dx}px, ${dy}px) rotate(${rotation}deg)`,
        opacity: e,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 16,
          top: 16,
          width: 14,
          height: 14,
          borderRadius: 7,
          backgroundColor: accent,
        }}
      />
      <BaselineText size={34} weight={700} color="#F8FAFC" baseline={84} x={16} width={128} align="left">
        {number}
      </BaselineText>
      <div
        style={{
          position: 'absolute',
          left: 16,
          top: 112,
          width: 128,
          height: 6,
          borderRadius: 3,
          backgroundColor: '#1E293B',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            height: 6,
            width: (128 * fill) / 100,
            backgroundColor: accent,
          }}
        />
      </div>
    </div>
  );
};

export const Cards: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: 'linear-gradient(135deg, #040711, #1E1B4B)'}}>
      {Array.from({length: 60}, (_, i) => (
        <Card key={i} i={i} f={f} />
      ))}
    </AbsoluteFill>
  );
};
