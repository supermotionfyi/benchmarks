use crate::common::{FONT, FPS, HEIGHT, WIDTH, css_gradient, mix_hex};
use fframes::{AudioMap, AudioTimestamp::Eof, AudioTimestamp::Second, AudioTrack, Frame, Svgr};
use serde::Deserialize;

pub const BAR_COUNT: usize = 24;

#[derive(Debug, Deserialize)]
pub struct Caption {
    pub from: usize,
    pub to: usize,
    pub words: Vec<String>,
}

pub struct Long {
    captions: Vec<Caption>,
}

fn progress_bar(width: f32) -> Svgr<'static> {
    if width <= 0.0 {
        return Svgr::empty();
    }
    fframes::svgr!(<rect x="0" y="1072" width={width} height="8" fill="#FFD23F" />)
}

impl Long {
    pub fn new(captions: Vec<Caption>) -> Self {
        Self { captions }
    }

    pub fn audio() -> AudioMap<'static> {
        AudioMap::from([AudioTrack::new("tone.wav", Second(0.)..Eof)])
    }

    pub fn render(&self, frame: Frame) -> Svgr<'_> {
        let f = frame.index as f32;
        let background = css_gradient(160.0, WIDTH as f32, HEIGHT as f32);
        let bars: Vec<Svgr> = (0..BAR_COUNT)
            .map(|i| {
                let i = i as f32;
                let height = 60.0 + 200.0 * (0.5 + 0.5 * (f / 9.0 + i * 0.6).sin()) * (0.5 + 0.5 * (f / 47.0 + i).sin());
                fframes::svgr!(
                    <rect x={96.0 + i * 73.0} y={760.0 - height} width="44" height={height} rx="8" fill={mix_hex(0x7C3AED, 0x38BDF8, i / 23.0)} />
                )
            })
            .collect();
        let seconds = frame.index / FPS;
        let clock = format!("{:02}:{:02}", seconds / 60, seconds % 60);
        let progress = WIDTH as f32 * f / 1799.0;

        fframes::svgr!(
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width={WIDTH} height={HEIGHT}>
                <defs>
                    <linearGradient id="background" gradientUnits="userSpaceOnUse" x1={background.x1} y1={background.y1} x2={background.x2} y2={background.y2}>
                        <stop offset="0" stop-color="#0B1020" />
                        <stop offset="1" stop-color="#312E81" />
                    </linearGradient>
                </defs>
                <rect x="0" y="0" width="1920" height="1080" fill="url(#background)" />
                {bars}
                {self.active_caption(frame.index)}
                <text x="1856" y="92" font-family={FONT} font-size="36" font-weight="600" fill="#F8FAFC" text-anchor="end">
                    {clock}
                </text>
                {progress_bar(progress)}
            </svg>
        )
    }

    fn active_caption(&self, frame: usize) -> Svgr<'_> {
        let Some(caption) = self.captions.iter().find(|c| c.from <= frame && frame < c.to) else {
            return Svgr::empty();
        };
        let elapsed = (frame - caption.from) as f32;
        let current = ((elapsed / (caption.to - caption.from) as f32) * caption.words.len() as f32).floor() as usize;
        let words: Vec<Svgr> = caption
            .words
            .iter()
            .enumerate()
            .map(|(k, word)| {
                let fill = if k == current { "#FFD23F" } else { "#94A3B8" };
                let separator = if k == 0 { "" } else { " " };
                fframes::svgr!(
                    <tspan fill={fill}>
                        {separator}
                        {word.as_str()}
                    </tspan>
                )
            })
            .collect();
        fframes::svgr!(
            <text x="960" y="920" font-family={FONT} font-size="64" font-weight="700" text-anchor="middle">
                {words}
            </text>
        )
    }
}