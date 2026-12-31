use clap::Args;
use fframes::cli::{self, Renderer};
use fframes::{
    AudioMixOptions, CombinedMediaProvider, EncoderOptions, MediaDirectory, MediaProvider,
    RenderOptions, cpu::CpuRenderingBackend,
};
use fframes_skia_renderer::cli::SkiaRenderers;
use fframes_skia_renderer::{
    SkiaFFramesRenderer, SkiaFrameExport, SkiaPipelineConcurrencyPolicy, SkiaPipelineConfig,
};
use fframes_bench::{BenchVideo, Caption, SceneKind, Track, common::FONT, common::HEIGHT, common::WIDTH};
use std::path::{Path, PathBuf};
use std::process::ExitCode;

#[cfg(target_os = "macos")]
use fframes_skia_renderer::metal::SkiaMetalCtx;
#[cfg(not(target_os = "macos"))]
use fframes_skia_renderer::vulkan::SkiaVulkanCtx;

#[derive(Debug, Clone, Args)]
struct AppArgs {
    #[arg(long, default_value = "title", global = true)]
    scene: SceneKind,
    #[arg(long, default_value = "default", global = true)]
    track: Track,
    #[arg(long, default_value = "../../assets", global = true)]
    assets: PathBuf,
}

const X264_TUNED: &[(&str, &str)] = &[("crf", "18"), ("preset", "medium"), ("profile", "high")];
const X264_FASTEST: &[(&str, &str)] = &[
    ("preset", "ultrafast"),
    ("tune", "animation"),
    ("bf", "2"),
    ("crf", "18"),
];
const AUDIO_SAMPLE_RATE: usize = 48_000;

const ANY_ENCODER: &str = "libx264";

fn main() -> ExitCode {
    let args = cli::parse::<AppArgs>();
    let AppArgs { scene, track, assets } = args.app.clone();
    let video = BenchVideo::new(scene, load_captions(&assets, scene));
    let fonts_dir = read_media_dir(assets.join("fonts"));
    let fonts = prepare(fonts_dir.process_media_source());
    let sources = load_sources(scene, &assets);
    let combined = CombinedMediaProvider::from([&fonts as &dyn MediaProvider, &sources]);
    let pipeline = pipeline(track);

    if args.renderer.unwrap_or(Renderer::Gpu) != Renderer::Gpu {
        return cli::new(&video, render_options(track, &combined))
            .args(args)
            .backend(CpuRenderingBackend::default())
            .renderers(SkiaRenderers::gpu(pipeline))
            .run();
    }

    #[cfg(target_os = "macos")]
    let gpu = SkiaMetalCtx::new(WIDTH, HEIGHT).unwrap_or_else(|err| no_gpu(&err.to_string()));
    #[cfg(not(target_os = "macos"))]
    let gpu = SkiaVulkanCtx::new(WIDTH, HEIGHT).unwrap_or_else(|err| no_gpu(&err.to_string()));
    #[cfg(target_os = "macos")]
    let backend = SkiaFFramesRenderer::new_metal(&gpu, pipeline).unwrap_or_else(|err| no_gpu(&err.to_string()));
    #[cfg(not(target_os = "macos"))]
    let backend = SkiaFFramesRenderer::new_vulkan(&gpu, pipeline).unwrap_or_else(|err| no_gpu(&err.to_string()));
    let backend = backend.frame_export(frame_export());

    cli::new(&video, render_options(track, &combined))
        .args(args)
        .backend(backend)
        .renderers(SkiaRenderers::gpu(pipeline))
        .run()
}

fn frame_export() -> SkiaFrameExport {
    match std::env::var("FFRAMES_FRAME_EXPORT").as_deref() {
        Ok("cpu") => SkiaFrameExport::CpuConversion,
        Ok("gpu") => SkiaFrameExport::GpuConversion,
        Ok("auto") | Err(_) => SkiaFrameExport::Auto,
        Ok(other) => {
            eprintln!("fframes-bench: FFRAMES_FRAME_EXPORT={other}, expected auto, gpu or cpu");
            std::process::exit(2);
        }
    }
}

fn no_gpu(message: &str) -> ! {
    eprintln!("fframes-bench: no Skia GPU context: {message}");
    eprintln!("fframes-bench: render with `--renderer skia-cpu` or `--renderer cpu` instead");
    std::process::exit(1)
}

fn load_sources(scene: SceneKind, assets: &Path) -> fframes::DynamicMediaProvider<'static> {
    let mut sources = fframes::DynamicMediaProvider::default();
    if scene == SceneKind::Footage {
        sources = sources.with_video(
            "clip.mp4",
            fframes::media::VideoMedia {
                path: assets.join("clip.mp4"),
                metadata: None,
            },
        );
    }
    if scene == SceneKind::Long {
        let tone = assets.join("tone.wav");
        let audio = fframes::media::PreloadedAudioData::decode_raw_file_stereo(None, &tone)
            .unwrap_or_else(|err| {
                eprintln!("fframes-bench: can not decode {}: {err:?}", tone.display());
                std::process::exit(1);
            });
        sources = sources.with_audio("tone.wav", fframes::AudioData::Preloaded(audio));
    }
    sources
}

fn prepare<T>(result: Result<T, fframes::FFramesRendererError>) -> T {
    result.unwrap_or_else(|err| {
        eprintln!("fframes-bench: can not prepare media: {err}");
        std::process::exit(1);
    })
}

fn read_media_dir(path: impl AsRef<Path>) -> MediaDirectory {
    let path = path.as_ref();
    match MediaDirectory::read_folder_with_report(path) {
        Ok((directory, _)) => directory,
        Err(err) => {
            eprintln!("fframes-bench: can not read media folder {}: {err}", path.display());
            std::process::exit(1);
        }
    }
}

fn load_captions(assets: &Path, scene: SceneKind) -> Vec<Caption> {
    if scene != SceneKind::Long {
        return Vec::new();
    }
    let path = assets.join("captions.json");
    let text = std::fs::read_to_string(&path).unwrap_or_else(|err| {
        eprintln!("fframes-bench: can not read {}: {err}", path.display());
        std::process::exit(1);
    });
    serde_json::from_str(&text).unwrap_or_else(|err| {
        eprintln!("fframes-bench: bad captions in {}: {err}", path.display());
        std::process::exit(1);
    })
}

fn pipeline(track: Track) -> SkiaPipelineConfig {
    let defaults = SkiaPipelineConfig::default();
    match track {
        Track::Default => SkiaPipelineConfig {
            concurrency_policy: SkiaPipelineConcurrencyPolicy::MaxPerformance,
            ..defaults
        },
        Track::Tuned | Track::TunedAnyEncoder => SkiaPipelineConfig {
            concurrency_policy: env_usize("FFRAMES_GPU_CONTEXTS")
                .map_or(SkiaPipelineConcurrencyPolicy::MaxPerformance, |contexts| {
                    SkiaPipelineConcurrencyPolicy::Concurrency(contexts.max(1))
                }),
            encoder_threads: env_usize("FFRAMES_ENCODER_THREADS")
                .unwrap_or(defaults.encoder_threads)
                .max(1),
            buffer_queue_size: env_usize("FFRAMES_BUFFER_QUEUE")
                .unwrap_or(defaults.buffer_queue_size)
                .max(1),
            cache: defaults.cache,
        },
    }
}

fn env_usize(name: &str) -> Option<usize> {
    std::env::var(name).ok().and_then(|value| value.parse().ok())
}

fn x264_threads(track: Track) -> Option<&'static str> {
    if track == Track::Default {
        return None;
    }
    let threads = env_usize("FFRAMES_X264_THREADS")?.to_string();
    Some(Box::leak(threads.into_boxed_str()))
}

fn video_encoder(track: Track) -> EncoderOptions<'static> {
    match track {
        Track::Default | Track::Tuned => EncoderOptions {
            preferred_encoder: Some("libx264"),
            codec_params: Some(with_threads(X264_TUNED, x264_threads(track))),
            ..EncoderOptions::default()
        },
        Track::TunedAnyEncoder => {
            let encoder = std::env::var("FFRAMES_ANY_ENCODER").unwrap_or_else(|_| ANY_ENCODER.to_owned());
            let encoder: &'static str = Box::leak(encoder.into_boxed_str());
            match encoder {
                "libx264" => EncoderOptions {
                    preferred_encoder: Some(encoder),
                    codec_params: Some(with_threads(X264_FASTEST, x264_threads(track))),
                    ..EncoderOptions::default()
                },
                _ => EncoderOptions {
                    preferred_encoder: Some(encoder),
                    ..EncoderOptions::default()
                },
            }
        }
    }
}

fn with_threads(base: &'static [(&'static str, &'static str)], threads: Option<&'static str>) -> &'static [(&'static str, &'static str)] {
    let Some(threads) = threads else {
        return base;
    };
    Box::leak(
        base.iter()
            .copied()
            .chain(std::iter::once(("threads", threads)))
            .collect::<Vec<_>>()
            .into_boxed_slice(),
    )
}

fn render_options<'media>(track: Track, media: &'media dyn MediaProvider<'media>) -> RenderOptions<'static, 'media> {
    RenderOptions {
        media: Some(media),
        audio_encoder_options: EncoderOptions {
            sample_rate: AUDIO_SAMPLE_RATE,
            ..EncoderOptions::default()
        },
        video_encoder_options: video_encoder(track),
        default_font: FONT,
        audio_mix: AudioMixOptions {
            master_gain_db: 0.0,
            limiter: None,
            declick: false,
        },
        ..RenderOptions::default()
    }
}