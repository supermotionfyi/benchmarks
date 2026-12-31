use crate::common::{FONT, HEIGHT, WIDTH, css_gradient, ease, mix_hex};
use fframes::{Frame, Rotate, Svgr, Transform};

const CARD_COUNT: u32 = 60;
const CARD_WIDTH: f32 = 160.0;
const CARD_HEIGHT: f32 = 140.0;
const CARD_HALF_W: f32 = CARD_WIDTH / 2.0;
const CARD_HALF_H: f32 = CARD_HEIGHT / 2.0;
const SHADOW_BLUR_SIGMA: f32 = 14.0;
const SHADOW_OFFSET_Y: f32 = 14.0;
const SHADOW_MARGIN: f32 = 4.0 * SHADOW_BLUR_SIGMA;
const TRACK_X: f32 = 16.0 - CARD_HALF_W;
const TRACK_Y: f32 = 112.0 - CARD_HALF_H;
const TRACK_WIDTH: f32 = 128.0;
const TRACK_HEIGHT: f32 = 6.0;

pub fn render(frame: Frame) -> Svgr<'static> {
    let f = frame.index as f32;
    let background = css_gradient(135.0, WIDTH as f32, HEIGHT as f32);
    let shadow_x = -CARD_HALF_W - SHADOW_MARGIN;
    let shadow_y = -CARD_HALF_H + SHADOW_OFFSET_Y - SHADOW_MARGIN;
    let shadow_w = CARD_WIDTH + 2.0 * SHADOW_MARGIN;
    let shadow_h = CARD_HEIGHT + 2.0 * SHADOW_MARGIN;
    let cards: Vec<Svgr> = (0..CARD_COUNT).map(|i| card(frame.index, f, i)).collect();

    fframes::svgr!(
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width={WIDTH} height={HEIGHT}>
            <defs>
                <linearGradient id="background" gradientUnits="userSpaceOnUse" x1={background.x1} y1={background.y1} x2={background.x2} y2={background.y2}>
                    <stop offset="0" stop-color="#040711" />
                    <stop offset="1" stop-color="#1E1B4B" />
                </linearGradient>
                <filter id="card-shadow" filterUnits="userSpaceOnUse" x={shadow_x} y={shadow_y} width={shadow_w} height={shadow_h} color-interpolation-filters="sRGB">
                    <feGaussianBlur stdDeviation={SHADOW_BLUR_SIGMA} />
                </filter>
                <clipPath id="track-clip">
                    <rect x={TRACK_X} y={TRACK_Y} width={TRACK_WIDTH} height={TRACK_HEIGHT} rx="3" />
                </clipPath>
            </defs>
            <rect x="0" y="0" width="1920" height="1080" fill="url(#background)" />
            {cards}
        </svg>
    )
}

fn card(frame: usize, f: f32, index: u32) -> Svgr<'static> {
    let i = index as f32;
    let column = i % 10.0;
    let row = (i / 10.0).floor();
    let center_x = 120.0 + column * 186.7;
    let center_y = 110.0 + row * 172.0;
    let e = ease((f - i / 2.0) / 18.0);
    let offset_x = 6.0 * ((f + 3.0 * i) / 19.0).cos();
    let offset_y = 10.0 * ((f + 5.0 * i) / 14.0).sin() + 60.0 * (1.0 - e);
    let rotation = 3.5 * ((f + 7.0 * i) / 20.0).sin();
    let dot = mix_hex(0x38BDF8, 0xF472B6, 0.5 + 0.5 * ((f + 9.0 * i) / 15.0).sin());
    let number = (f * 2.4).floor() as i64 + 17 * i64::from(index);
    let fill_percent = 25 + (3 * frame as i64 + 19 * i64::from(index)) % 75;
    let fill_width = TRACK_WIDTH * fill_percent as f32 / 100.0;
    let place = Transform {
        translate_x: (center_x + offset_x) as f64,
        translate_y: (center_y + offset_y) as f64,
        rotate: Rotate::from(rotation),
        ..Transform::default()
    };

    fframes::svgr!(
        <g transform={place}>
            <g opacity={e}>
                <rect x={-CARD_HALF_W} y={-CARD_HALF_H + SHADOW_OFFSET_Y} width={CARD_WIDTH} height={CARD_HEIGHT} rx="18" fill="#00000080" filter="url(#card-shadow)" />
                <rect x={-CARD_HALF_W} y={-CARD_HALF_H} width={CARD_WIDTH} height={CARD_HEIGHT} rx="18" fill="#0F172A" />
                <rect x={-CARD_HALF_W + 0.5} y={-CARD_HALF_H + 0.5} width={CARD_WIDTH - 1.0} height={CARD_HEIGHT - 1.0} rx="17.5" fill="none" stroke="#334155" stroke-width="1" />
                <circle cx={-CARD_HALF_W + 23.0} cy={-CARD_HALF_H + 23.0} r="7" fill={dot} />
                <text x={TRACK_X} y={-CARD_HALF_H + 84.0} font-family={FONT} font-size="34" font-weight="700" fill="#F8FAFC">
                    {number.to_string()}
                </text>
                <rect x={TRACK_X} y={TRACK_Y} width={TRACK_WIDTH} height={TRACK_HEIGHT} rx="3" fill="#1E293B" />
                <rect x={TRACK_X} y={TRACK_Y} width={fill_width} height={TRACK_HEIGHT} fill={dot} clip-path="url(#track-clip)" />
            </g>
        </g>
    )
}