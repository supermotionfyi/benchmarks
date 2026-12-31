use crate::common::{FONT, FPS, HEIGHT, WIDTH, ease};
use fframes::{Clip, FFramesContext, Frame, Svgr, Transform};

const PIP_WIDTH: f32 = 480.0;
const PIP_HEIGHT: f32 = 270.0;
const PIP_X: f32 = WIDTH as f32 - 48.0 - PIP_WIDTH;
const PIP_Y: f32 = HEIGHT as f32 - 48.0 - PIP_HEIGHT;
const SHADOW_SIGMA: f32 = 16.0;
const SHADOW_OFFSET_Y: f32 = 12.0;
const SHADOW_MARGIN: f32 = 4.0 * SHADOW_SIGMA;
const LOWER_THIRD_X: f32 = 64.0;
const LOWER_THIRD_Y: f32 = 886.0;
const LOWER_THIRD_START_X: f32 = -800.0;
const CLIP_SECONDS: f64 = 10.0;
const PIP_CLIP_START_SECONDS: f64 = 60.0 / FPS as f64;
const PIP_WRAP_SECONDS: f64 = CLIP_SECONDS - PIP_CLIP_START_SECONDS;

pub struct Footage<'a> {
    main: Clip<'a>,
    pip: Clip<'a>,
    pip_wrapped: Clip<'a>,
}

impl Default for Footage<'_> {
    fn default() -> Self {
        Self {
            main: Clip::new("clip.mp4", 0.0..CLIP_SECONDS),
            pip: Clip::new("clip.mp4", PIP_CLIP_START_SECONDS..CLIP_SECONDS),
            pip_wrapped: Clip::new("clip.mp4", 0.0..PIP_CLIP_START_SECONDS).at(PIP_WRAP_SECONDS as f32),
        }
    }
}

impl Footage<'_> {
    pub fn render(&self, frame: Frame, ctx: &FFramesContext<'_, '_>) -> Svgr<'static> {
        let f = frame.index as f32;
        let main = self.main.image(&frame, ctx);
        let pip = if (frame.index as f64) < PIP_WRAP_SECONDS * FPS as f64 { &self.pip } else { &self.pip_wrapped }
            .image_at_width(&frame, ctx, PIP_WIDTH as u32);
        let lower_third_x = LOWER_THIRD_START_X + (LOWER_THIRD_X - LOWER_THIRD_START_X) * ease((f - 15.0) / 24.0);
        let shadow_x = PIP_X - SHADOW_MARGIN;
        let shadow_y = PIP_Y + SHADOW_OFFSET_Y - SHADOW_MARGIN;
        let shadow_w = PIP_WIDTH + 2.0 * SHADOW_MARGIN;
        let shadow_h = PIP_HEIGHT + 2.0 * SHADOW_MARGIN;

        fframes::svgr!(
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width={WIDTH} height={HEIGHT}>
                <defs>
                    <filter id="pip-shadow" filterUnits="userSpaceOnUse" x={shadow_x} y={shadow_y} width={shadow_w} height={shadow_h} color-interpolation-filters="sRGB">
                        <feGaussianBlur stdDeviation={SHADOW_SIGMA} />
                    </filter>
                    <clipPath id="pip-clip">
                        <rect x={PIP_X} y={PIP_Y} width={PIP_WIDTH} height={PIP_HEIGHT} rx="20" />
                    </clipPath>
                </defs>
                {main.map(|image| fframes::svgr!(
                    <image href={image.href()} x="0" y="0" width="1920" height="1080" />
                ))}
                <rect x={PIP_X} y={PIP_Y + SHADOW_OFFSET_Y} width={PIP_WIDTH} height={PIP_HEIGHT} rx="20" fill="#00000080" filter="url(#pip-shadow)" />
                {pip.map(|image| fframes::svgr!(
                    <image href={image.href()} x={PIP_X} y={PIP_Y} width={PIP_WIDTH} height={PIP_HEIGHT} clip-path="url(#pip-clip)" />
                ))}
                <rect x={PIP_X + 2.0} y={PIP_Y + 2.0} width={PIP_WIDTH - 4.0} height={PIP_HEIGHT - 4.0} rx="18" fill="none" stroke="#FFFFFF" stroke-width="4" />
                <g transform={Transform::translate(lower_third_x as f64, LOWER_THIRD_Y as f64)}>
                    <rect x="0" y="0" width="760" height="130" rx="16" fill="#0B1020D9" />
                    <text x="32" y="60" font-family={FONT} font-size="48" font-weight="700" fill="#F8FAFC">
                        "Picture in picture"
                    </text>
                    <text x="32" y="104" font-family={FONT} font-size="30" font-weight="400" fill="#94A3B8">
                        {format!("frame {:03}", frame.index)}
                    </text>
                </g>
            </svg>
        )
    }
}