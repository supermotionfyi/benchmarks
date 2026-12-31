import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

export const INTER = 'Inter';

loadFont({family: INTER, url: staticFile('fonts/Inter-Regular.ttf'), weight: '400'});
loadFont({family: INTER, url: staticFile('fonts/Inter-SemiBold.ttf'), weight: '600'});
loadFont({family: INTER, url: staticFile('fonts/Inter-Bold.ttf'), weight: '700'});
