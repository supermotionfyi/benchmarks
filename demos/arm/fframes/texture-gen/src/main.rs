#![allow(dead_code, unused_imports)]
use std::fs;
use std::path::{Path, PathBuf};
use std::process::ExitCode;

use fframes::three_d::{Rgb, Texture, vec2};

const RACK_Z: f32 = -1.3;

#[path = "../../examples/arm/src/effects.rs"]
mod effects;

mod lab {
    include!(concat!(env!("OUT_DIR"), "/lab.rs"));

    pub fn floor_maps() -> (Texture, Texture, Texture) {
        floor_textures()
    }

    pub fn hazard_map() -> Texture {
        hazard_texture()
    }

    pub fn screen_map() -> Texture {
        screen_texture()
    }
}

fn rgba8(texture: &Texture) -> (u32, u32, Vec<u8>) {
    let texture = texture.clone().repeat(1.0, 1.0);
    let (w, h) = (texture.width, texture.height);
    let mut rgba = Vec::with_capacity((w * h * 4) as usize);
    for y in 0..h {
        for x in 0..w {
            let u = (x as f32 + 0.5) / w as f32;
            let v = (y as f32 + 0.5) / h as f32;
            let c = texture.sample(vec2(u, v));
            if texture.srgb {
                let [r, g, b] = Rgb::from([c.x, c.y, c.z]).to_srgb8();
                rgba.extend([r, g, b, (c.w * 255.0 + 0.5) as u8]);
            } else {
                for channel in [c.x, c.y, c.z, c.w] {
                    rgba.push((channel * 255.0 + 0.5) as u8);
                }
            }
        }
    }
    (w, h, rgba)
}

fn save(dir: &Path, name: &str, texture: &Texture) -> Result<(), String> {
    let (w, h, rgba) = rgba8(texture);
    let image = image::RgbaImage::from_raw(w, h, rgba)
        .ok_or_else(|| format!("{name}: image buffer has the wrong size"))?;
    image
        .save(dir.join(name))
        .map_err(|err| format!("{name}: {err}"))
}

fn write_all(dir: &Path) -> Result<(), String> {
    let (color, ao_rough, normals) = lab::floor_maps();
    save(dir, "floor-color.png", &color)?;
    save(dir, "floor-ao-rough.png", &ao_rough)?;
    save(dir, "floor-normal.png", &normals)?;
    save(dir, "hazard.png", &lab::hazard_map())?;
    save(dir, "screen.png", &lab::screen_map())?;
    let grid = effects::grid_texture(0.05, 5, Rgb::hex(0x50545a), Rgb::hex(0xa8aaa7));
    save(dir, "grid.png", &grid)?;
    Ok(())
}

fn main() -> ExitCode {
    let dir = std::env::args_os()
        .nth(1)
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("generated-textures"));
    if let Err(err) = fs::create_dir_all(&dir) {
        eprintln!("arm-texture-gen: cannot create {}: {err}", dir.display());
        return ExitCode::FAILURE;
    }
    if let Err(err) = write_all(&dir) {
        eprintln!("arm-texture-gen: {err}");
        return ExitCode::FAILURE;
    }
    println!("arm-texture-gen: wrote 6 textures to {}", dir.display());
    ExitCode::SUCCESS
}
