import React from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame} from 'remotion';
import {Audio} from '@remotion/media';
import {BaselineText, mix} from '../common';
import captions from '../captions.json';

type Caption = {from: number; to: number; words: string[]};

const CAPTIONS = captions as Caption[];

const pad2 = (n: number) => String(n).padStart(2, '0');

export const Long: React.FC = () => {
  const f = useCurrentFrame();

  const seconds = Math.floor(f / 30);
  const clock = `${pad2(Math.floor(seconds / 60))}:${pad2(seconds % 60)}`;

  const caption = CAPTIONS.find((c) => c.from <= f && f < c.to);
  const currentWord = caption
    ? Math.floor(((f - caption.from) / (caption.to - caption.from)) * caption.words.length)
    : -1;

  return (
    <AbsoluteFill style={{background: 'linear-gradient(160deg, #0B1020, #312E81)'}}>
      {Array.from({length: 24}, (_, i) => {
        const height = 60 + 200 * (0.5 + 0.5 * Math.sin(f / 9 + i * 0.6)) * (0.5 + 0.5 * Math.sin(f / 47 + i));
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: 96 + i * 73,
              top: 760 - height,
              width: 44,
              height,
              borderRadius: 8,
              backgroundColor: mix('#7C3AED', '#38BDF8', i / 23),
            }}
          />
        );
      })}
      {caption ? (
        <BaselineText size={64} weight={700} color="#94A3B8" baseline={920} x={0} width={1920} align="center">
          {caption.words.map((word, k) => (
            <span key={k} style={{color: k === currentWord ? '#FFD23F' : '#94A3B8'}}>
              {k === caption.words.length - 1 ? word : `${word} `}
            </span>
          ))}
        </BaselineText>
      ) : null}
      <BaselineText size={36} weight={600} color="#F8FAFC" baseline={92} x={0} width={1856} align="right">
        {clock}
      </BaselineText>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 1072,
          width: (1920 * f) / 1799,
          height: 8,
          backgroundColor: '#FFD23F',
        }}
      />
      <Audio src={staticFile('tone.wav')} />
    </AbsoluteFill>
  );
};
