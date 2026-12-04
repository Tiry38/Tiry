import React from 'react';
import {Composition} from 'remotion';
import {Reel} from './Reel';
import {DUR} from './schnitt';
import {Cover} from './Cover';
import {ReelV2, DUR2} from './ReelV2';
import {ReelV3, DUR3} from './ReelV3';
import {ReelV4, DUR4} from './ReelV4';
import {ReelTV, DUR_TV} from './ReelTV';
import {ReelTT, DUR_TT} from './ReelTT';

export const Root: React.FC = () => (
  <>
    <Composition id="ReelTT" component={ReelTT} durationInFrames={DUR_TT} fps={30} width={1080} height={1920} defaultProps={{bgm: true, ton: true}} />
    <Composition id="ReelTTSprecher" component={ReelTT} durationInFrames={DUR_TT} fps={30} width={1080} height={1920} defaultProps={{bgm: true, ton: true, spr: true}} />
    <Composition id="ReelTTStumm" component={ReelTT} durationInFrames={DUR_TT} fps={30} width={1080} height={1920} defaultProps={{bgm: false, ton: false}} />
    <Composition id="Reel" component={Reel} durationInFrames={DUR} fps={30} width={1080} height={1920} defaultProps={{feed: false, bgm: true, ton: true}} />
    <Composition id="ReelStumm" component={Reel} durationInFrames={DUR} fps={30} width={1080} height={1920} defaultProps={{feed: false, bgm: false, ton: false}} />
    <Composition id="Feed" component={Reel} durationInFrames={DUR} fps={30} width={1080} height={1350} defaultProps={{feed: true, bgm: true, ton: true}} />
    <Composition id="Titel" component={Cover} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{feed: false}} />
    <Composition id="TitelFeed" component={Cover} durationInFrames={1} fps={30} width={1080} height={1350} defaultProps={{feed: true}} />
    <Composition id="ReelV2" component={ReelV2} durationInFrames={DUR2} fps={30} width={1080} height={1920} defaultProps={{feed: false, bgm: true, ton: true}} />
    <Composition id="FeedV2" component={ReelV2} durationInFrames={DUR2} fps={30} width={1080} height={1350} defaultProps={{feed: true, bgm: true, ton: true}} />
    <Composition id="ReelV3" component={ReelV3} durationInFrames={DUR3} fps={30} width={1080} height={1920} defaultProps={{feed: false, bgm: true, ton: true}} />
    <Composition id="FeedV3" component={ReelV3} durationInFrames={DUR3} fps={30} width={1080} height={1350} defaultProps={{feed: true, bgm: true, ton: true}} />
    <Composition id="ReelV4" component={ReelV4} durationInFrames={DUR4} fps={30} width={1080} height={1920} defaultProps={{feed: false, bgm: true, ton: true}} />
    <Composition id="FeedV4" component={ReelV4} durationInFrames={DUR4} fps={30} width={1080} height={1350} defaultProps={{feed: true, bgm: true, ton: true}} />
    <Composition id="VeloTV" component={ReelTV} durationInFrames={DUR_TV} fps={30} width={1920} height={1080} defaultProps={{bgm: true, ton: true}} />
  </>
);
