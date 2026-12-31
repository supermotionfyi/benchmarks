import React from 'react';
import {Composition} from 'remotion';
import './fonts';
import {Title} from './scenes/Title';
import {Cards} from './scenes/Cards';
import {Effects} from './scenes/Effects';
import {Footage} from './scenes/Footage';
import {Long} from './scenes/Long';

const SIZE = {width: 1920, height: 1080, fps: 30};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="title" component={Title} durationInFrames={150} {...SIZE} />
      <Composition id="cards" component={Cards} durationInFrames={150} {...SIZE} />
      <Composition id="effects" component={Effects} durationInFrames={150} {...SIZE} />
      <Composition id="footage" component={Footage} durationInFrames={300} {...SIZE} />
      <Composition id="long" component={Long} durationInFrames={1800} {...SIZE} />
    </>
  );
};
