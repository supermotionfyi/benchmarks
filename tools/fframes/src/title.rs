use crate::common::{FONT, HEIGHT, WIDTH, clamp, ease};
use fframes::{Frame, Rotate, Scale, Svgr, Transform};

pub fn render(frame: Frame) -> Svgr<'static> {
    let f = frame.index as f32;
    let square = Transform {
        translate_x: 960.0,
        translate_y: 360.0,
        rotate: Rotate::from(f * 1.2),
        scale: Scale::from(0.6 + 0.4 * ease(f / 20.0)),
        ..Transform::default()
    };
    let title_rise = 40.0 * (1.0 - ease((f - 6.0) / 20.0));
    let bar = 600.0 * clamp(f / 149.0);

    fframes::svgr!(
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width={WIDTH} height={HEIGHT}>
            <rect x="0" y="0" width="1920" height="1080" fill="#0B1020" />
            <rect x="-110" y="-110" width="220" height="220" rx="36" fill="#7C3AED" transform={square} />
            <text x="960" y={660.0 + title_rise} font-family={FONT} font-size="120" font-weight="700" fill="#F8FAFC" text-anchor="middle" opacity={clamp((f - 6.0) / 14.0)}>
                "Hello from code"
            </text>
            <text x="960" y="740" font-family={FONT} font-size="40" font-weight="400" fill="#94A3B8" text-anchor="middle" opacity={clamp((f - 16.0) / 14.0)}>
                "1920 x 1080, 30 fps"
            </text>
            {bar_svg(bar)}
        </svg>
    )
}

fn bar_svg(width: f32) -> Svgr<'static> {
    if width <= 0.0 {
        return Svgr::empty();
    }
    fframes::svgr!(
        <rect x="660" y="800" width={width} height="8" rx={4.0f32.min(width / 2.0)} fill="#38BDF8" />
    )
}