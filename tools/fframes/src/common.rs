use fframes::Color;

pub const WIDTH: usize = 1920;
pub const HEIGHT: usize = 1080;
pub const FPS: usize = 30;

#[inline]
pub fn clamp(x: f32) -> f32 {
    x.max(0.0).min(1.0)
}

#[inline]
pub fn ease(x: f32) -> f32 {
    1.0 - (1.0 - clamp(x)).powi(3)
}

pub struct GradientLine {
    pub x1: f32,
    pub y1: f32,
    pub x2: f32,
    pub y2: f32,
}

// why: CSS linear-gradient angles are clockwise from "up" and the line spans the box corners.
pub fn css_gradient(angle_deg: f32, width: f32, height: f32) -> GradientLine {
    let radians = angle_deg.to_radians();
    let dir_x = radians.sin();
    let dir_y = -radians.cos();
    let half = ((width * dir_x).abs() + (height * dir_y).abs()) / 2.0;
    GradientLine {
        x1: width / 2.0 - dir_x * half,
        y1: height / 2.0 - dir_y * half,
        x2: width / 2.0 + dir_x * half,
        y2: height / 2.0 + dir_y * half,
    }
}

pub fn mix_hex(from: u32, to: u32, t: f32) -> Color {
    let channel = |shift: u32| -> u8 {
        let a = ((from >> shift) & 0xFF) as f32;
        let b = ((to >> shift) & 0xFF) as f32;
        (a + (b - a) * t).round() as u8
    };
    Color::rgb(channel(16), channel(8), channel(0))
}

pub const FONT: &str = "Inter";