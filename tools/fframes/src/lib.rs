pub mod cards;
pub mod common;
pub mod effects;
pub mod footage;
pub mod long;
pub mod title;

pub use footage::Footage;
pub use long::Caption;
pub use long::Long;

use clap::ValueEnum;
use common::{FPS, HEIGHT, WIDTH};
use fframes::{AudioMap, Color, Duration, FFramesContext, Frame, Svgr, Video};

#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum)]
pub enum SceneKind {
    Title,
    Cards,
    Effects,
    Footage,
    Long,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum)]
pub enum Track {
    Default,
    Tuned,
    TunedAnyEncoder,
}

pub struct BenchVideo<'a> {
    pub kind: SceneKind,
    footage: Footage<'a>,
    long: Long,
}

impl<'a> BenchVideo<'a> {
    pub fn new(kind: SceneKind, captions: Vec<Caption>) -> Self {
        Self {
            kind,
            footage: Footage::default(),
            long: Long::new(captions),
        }
    }
}

impl Video for BenchVideo<'_> {
    const FPS: usize = FPS;
    const WIDTH: usize = WIDTH;
    const HEIGHT: usize = HEIGHT;
    const BACKGROUND_COLOR: Color = Color::BLACK;

    fn duration(&self) -> Duration<'_> {
        Duration::Frames(match self.kind {
            SceneKind::Title | SceneKind::Cards | SceneKind::Effects => 150,
            SceneKind::Footage => 300,
            SceneKind::Long => 1800,
        })
    }

    fn audio(&self) -> AudioMap<'_> {
        match self.kind {
            SceneKind::Long => Long::audio(),
            _ => AudioMap::none(),
        }
    }

    fn render_frame<'a>(&'a self, frame: Frame, ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        match self.kind {
            SceneKind::Title => title::render(frame),
            SceneKind::Cards => cards::render(frame),
            SceneKind::Effects => effects::render(frame),
            SceneKind::Footage => self.footage.render(frame, ctx),
            SceneKind::Long => self.long.render(frame),
        }
    }
}