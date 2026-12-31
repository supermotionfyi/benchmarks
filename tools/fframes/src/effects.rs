use crate::common::{FONT, HEIGHT, WIDTH};
use fframes::{Color, Frame, Svgr, Transform};

const CIRCLE_COLORS: [u32; 8] = [0x7C3AED, 0x38BDF8, 0xF472B6, 0xFFD23F, 0x22C55E, 0xF97316, 0x6366F1, 0x14B8A6];
const CIRCLE_RADIUS: f32 = 260.0;
const GLOW_SIGMA: f32 = 60.0;
const GLOW_MARGIN: f32 = 4.0 * GLOW_SIGMA;
const PANEL_X: f32 = 410.0;
const PANEL_Y: f32 = 310.0;
const PANEL_WIDTH: f32 = 1100.0;
const PANEL_HEIGHT: f32 = 460.0;
const PANEL_RADIUS: f32 = 40.0;
const GLASS_SIGMA: f32 = 24.0;
const GLASS_MARGIN: f32 = 4.0 * GLASS_SIGMA;
const SHEEN_PERIOD: f32 = 2200.0;

pub fn render(frame: Frame) -> Svgr<'static> {
    let f = frame.index as f32;
    let glow_extent = CIRCLE_RADIUS + GLOW_MARGIN;
    let glass_x = PANEL_X - GLASS_MARGIN;
    let glass_y = PANEL_Y - GLASS_MARGIN;
    let glass_w = PANEL_WIDTH + 2.0 * GLASS_MARGIN;
    let glass_h = PANEL_HEIGHT + 2.0 * GLASS_MARGIN;
    let shift = (f * 8.0) % SHEEN_PERIOD;
    let glow = circles(f);

    fframes::svgr!(
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width={WIDTH} height={HEIGHT}>
            <defs>
                <filter id="glow" filterUnits="userSpaceOnUse" x={-glow_extent} y={-glow_extent} width={2.0 * glow_extent} height={2.0 * glow_extent} color-interpolation-filters="sRGB">
                    <feGaussianBlur stdDeviation={GLOW_SIGMA} />
                </filter>
                <filter id="glass" filterUnits="userSpaceOnUse" x={glass_x} y={glass_y} width={glass_w} height={glass_h} color-interpolation-filters="sRGB">
                    <feGaussianBlur stdDeviation={GLASS_SIGMA} />
                </filter>
                <clipPath id="panel-clip">
                    <rect x={PANEL_X} y={PANEL_Y} width={PANEL_WIDTH} height={PANEL_HEIGHT} rx={PANEL_RADIUS} />
                </clipPath>
                <mask id="title-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080" maskContentUnits="userSpaceOnUse">
                    <text x="960" y="620" font-family={FONT} font-size="220" font-weight="700" fill="#FFFFFF" text-anchor="middle">
                        "Effects"
                    </text>
                </mask>
                <linearGradient id="sheen" gradientUnits="userSpaceOnUse" x1={-shift} y1="0" x2={-shift + SHEEN_PERIOD} y2="0" spreadMethod="repeat">
                    <stop offset="0" stop-color="#FFFFFF" />
                    <stop offset="0.33" stop-color="#A78BFA" />
                    <stop offset="0.66" stop-color="#38BDF8" />
                    <stop offset="1" stop-color="#FFFFFF" />
                </linearGradient>
            </defs>
            <rect x="0" y="0" width="1920" height="1080" fill="#05060A" />
            {glow.clone()}
            <g clip-path="url(#panel-clip)">
                <g filter="url(#glass)">
                    <rect x="0" y="0" width="1920" height="1080" fill="#05060A" />
                    {glow}
                </g>
            </g>
            <rect x={PANEL_X} y={PANEL_Y} width={PANEL_WIDTH} height={PANEL_HEIGHT} rx={PANEL_RADIUS} fill="#FFFFFF1A" />
            <rect x={PANEL_X + 1.0} y={PANEL_Y + 1.0} width={PANEL_WIDTH - 2.0} height={PANEL_HEIGHT - 2.0} rx={PANEL_RADIUS - 1.0} fill="none" stroke="#FFFFFF40" stroke-width="2" />
            <rect x="0" y="0" width="1920" height="1080" fill="url(#sheen)" mask="url(#title-mask)" />
        </svg>
    )
}

fn circles(f: f32) -> Vec<Svgr<'static>> {
    CIRCLE_COLORS
        .iter()
        .enumerate()
        .map(|(i, color)| {
            let phase = i as f32 * 0.785;
            let center_x = 960.0 + 620.0 * (f / 40.0 + phase).cos();
            let center_y = 540.0 + 300.0 * (f / 31.0 + phase).sin();
            fframes::svgr!(
                <g transform={Transform::translate(center_x as f64, center_y as f64)}>
                    <g opacity="0.7" mix-blend-mode="screen" filter="url(#glow)">
                        <circle cx="0" cy="0" r={CIRCLE_RADIUS} fill={Color::hex_num(*color)} />
                    </g>
                </g>
            )
        })
        .collect()
}