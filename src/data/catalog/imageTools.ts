import { ToolDefinition } from '../../types/omniforge';

type RawImgTool = [
  slug: string,
  name: string,
  description: string,
  shelf: string,
  mode: string,
  opts?: {
    flagship?: boolean;
    ai?: boolean;
    aiSize?: string;
    batch?: boolean;
    signal?: string;
    origin?: 'jellykit' | 'hellyeah' | 'merged' | 'omniforge';
    accepts?: string[];
    outputs?: string[];
    handoff?: string[];
  }
];

const RAW_IMAGE_TOOLS: RawImgTool[] = [
  // Flagships & On-Device AI
  ['photo-editor', 'Photo Editor', 'Crop, adjust exposure/contrast, filter, annotate, and layer photos.', 'Flagship Workbenches', 'editor', { flagship: true, origin: 'merged' }],
  ['screenshot-studio', 'Screenshot Studio', 'Frame screenshots with aurora/gradient backgrounds, shadows, and annotations.', 'Flagship Workbenches', 'screenshot-studio', { flagship: true, origin: 'jellykit' }],
  ['ai-remove-background', 'AI Remove Background', 'Cut out subjects onto transparency or solid color with on-device segmentation.', 'On-Device AI', 'ai-remove-bg', { flagship: true, ai: true, aiSize: '14 MB ONNX U2Net (cached)', origin: 'hellyeah', signal: 'On-Device AI' }],
  ['ai-upscale-image', 'AI Upscale Image (2× / 4×)', 'Enlarge low-res photos 2× or 4× with edge-preserving super-resolution.', 'On-Device AI', 'ai-upscale', { flagship: true, ai: true, aiSize: '9 MB ONNX ESRGAN-lite (cached)', origin: 'hellyeah', signal: '2× / 4× Sharp' }],
  ['ai-remove-objects', 'AI Object Removal (Inpaint)', 'Paint over unwanted wires, blemishes, or objects and fill them locally.', 'On-Device AI', 'ai-inpaint', { flagship: true, ai: true, aiSize: '12 MB patch-inpaint engine', origin: 'hellyeah', signal: 'AI Inpaint' }],
  ['image-to-svg', 'Image to SVG Vectorizer', 'Trace logos, icons, and line drawings into clean scalable SVG paths.', 'On-Device AI', 'to-svg', { origin: 'hellyeah', outputs: ['image/svg+xml'] }],

  // Core Optimize, Resize, Crop, Convert
  ['image-compressor', 'Image Compressor', 'Shrink PNG, JPEG, and WebP file sizes with a live quality/byte preview.', 'Optimize & Convert', 'compress', { flagship: true, batch: true, signal: 'Live preview', origin: 'merged' }],
  ['image-optimizer', 'Image Optimizer (WebP)', 'One-click WebP optimization tuned for fast web delivery.', 'Optimize & Convert', 'optimize-webp', { batch: true, origin: 'jellykit' }],
  ['image-converter', 'Image Converter', 'Convert images cleanly between PNG, JPEG, WebP, AVIF, and BMP.', 'Optimize & Convert', 'convert', { batch: true, origin: 'merged' }],
  ['image-resizer', 'Image Resizer', 'Resize by exact pixels, percentage, or longest edge with aspect lock.', 'Transform & Crop', 'resize', { batch: true, origin: 'merged' }],
  ['image-cropper', 'Image Cropper', 'Crop to freehand regions or presets like 1:1, 4:5, 16:9, and 9:16.', 'Transform & Crop', 'crop', { origin: 'merged' }],
  ['image-rotator', 'Image Rotator', 'Rotate by 90° steps or arbitrary angle and straighten horizons.', 'Transform & Crop', 'rotate', { origin: 'jellykit' }],
  ['image-flipper', 'Image Flipper', 'Mirror any image horizontally or vertically without quality loss.', 'Transform & Crop', 'flip', { origin: 'jellykit' }],
  ['batch-resize-images', 'Batch Resize Images', 'Resize dozens of photos at once and export them as a ZIP.', 'Batch Processing', 'batch-resize', { batch: true, origin: 'jellykit', outputs: ['application/zip'] }],
  ['batch-convert-images', 'Batch Image Converter', 'Convert a whole batch of images into PNG, JPG, or WebP in one ZIP.', 'Batch Processing', 'batch-convert', { batch: true, origin: 'jellykit', outputs: ['application/zip'] }],
  ['batch-compress-images', 'Batch Image Compressor', 'Compress folders of images locally with target quality.', 'Batch Processing', 'batch-compress', { batch: true, origin: 'jellykit', outputs: ['application/zip'] }],
  ['batch-image-processor', 'Batch Image Processor', 'Resize, convert, strip EXIF, and compress many images into a ZIP.', 'Batch Processing', 'batch-all', { batch: true, origin: 'jellykit', outputs: ['application/zip'] }],
  ['batch-rotate-flip-crop', 'Batch Rotate, Flip & Crop', 'Apply consistent rotation, flips, and ratio crops across many images.', 'Batch Processing', 'batch-transform', { batch: true, origin: 'jellykit', outputs: ['application/zip'] }],
  ['batch-rotate-images', 'Batch Rotate Images', 'Rotate or flip multiple photos simultaneously.', 'Batch Processing', 'batch-rotate', { batch: true, origin: 'jellykit', outputs: ['application/zip'] }],
  ['batch-crop-to-ratio', 'Batch Crop to Ratio', 'Center-crop batches of photos to 1:1, 4:5, 16:9, or 9:16.', 'Batch Processing', 'batch-crop', { batch: true, origin: 'jellykit', outputs: ['application/zip'] }],

  // Specific Format Converters
  ['jpg-to-png', 'JPG to PNG', 'Convert JPEG images to lossless transparent-ready PNG.', 'Format Converters', 'convert-png', { batch: true, origin: 'jellykit' }],
  ['png-to-jpg', 'PNG to JPG', 'Convert PNG files to lightweight JPEG with background fill.', 'Format Converters', 'convert-jpg', { batch: true, origin: 'jellykit' }],
  ['jpg-to-webp', 'JPG to WebP', 'Convert JPEG photos into smaller modern WebP files.', 'Format Converters', 'convert-webp', { batch: true, origin: 'jellykit' }],
  ['png-to-webp', 'PNG to WebP', 'Convert lossless or transparent PNGs to WebP.', 'Format Converters', 'convert-webp', { batch: true, origin: 'jellykit' }],
  ['webp-to-jpg', 'WebP to JPG', 'Convert WebP images into universally supported JPEG.', 'Format Converters', 'convert-jpg', { batch: true, origin: 'jellykit' }],
  ['webp-to-png', 'WebP to PNG', 'Convert WebP images back to standard lossless PNG.', 'Format Converters', 'convert-png', { batch: true, origin: 'jellykit' }],
  ['avif-to-jpg', 'AVIF to JPG', 'Decode AVIF images in-browser and export as JPEG.', 'Format Converters', 'convert-jpg', { batch: true, origin: 'jellykit' }],
  ['avif-to-png', 'AVIF to PNG', 'Convert AVIF images to lossless PNG.', 'Format Converters', 'convert-png', { batch: true, origin: 'jellykit' }],
  ['bmp-to-png', 'BMP to PNG', 'Convert uncompressed BMP bitmaps to compact PNG.', 'Format Converters', 'convert-png', { batch: true, origin: 'jellykit' }],
  ['gif-to-png', 'GIF to PNG', 'Convert static GIFs or first frames to PNG.', 'Format Converters', 'convert-png', { batch: true, origin: 'jellykit' }],
  ['svg-to-png', 'SVG to PNG Rasterizer', 'Render SVG vector graphics to PNG at any target resolution.', 'Format Converters', 'svg-to-png', { origin: 'jellykit', accepts: ['image/svg+xml', '.svg'] }],
  ['image-to-ico', 'Image to ICO', 'Convert PNG, JPG, or SVG into a multi-size .ico favicon file.', 'Icons & Favicons', 'to-ico', { origin: 'jellykit' }],
  ['image-to-base64', 'Image to Base64', 'Encode any image into a Base64 Data URI for HTML or CSS.', 'Developer & Export', 'to-base64', { origin: 'jellykit', outputs: ['text/plain'] }],
  ['image-to-ascii-art', 'Image to ASCII Art', 'Convert photos into plain text, Unicode block art, or colored HTML.', 'Creative & Text', 'to-ascii', { origin: 'jellykit', outputs: ['text/plain'] }],

  // Metadata, Privacy & Analysis
  ['image-metadata', 'Image Metadata (EXIF)', 'Inspect camera model, lens, ISO, dimensions, and GPS coordinates.', 'Metadata & Privacy', 'metadata', { origin: 'jellykit' }],
  ['remove-image-metadata', 'Remove Image Metadata', 'Strip EXIF, GPS location, and camera tags locally.', 'Metadata & Privacy', 'strip-metadata', { batch: true, origin: 'merged' }],
  ['image-dimensions', 'Image Dimensions Inspector', 'Check exact width, height, aspect ratio, megapixels, and file size.', 'Metadata & Privacy', 'dimensions', { origin: 'jellykit' }],
  ['image-compare', 'Image Compare Slider', 'Compare two images side-by-side with an interactive split slider or diff view.', 'Metadata & Privacy', 'compare', { origin: 'jellykit' }],
  ['image-viewer', 'Image Viewer', 'Zoom, pan, and inspect images with keyboard controls.', 'Metadata & Privacy', 'viewer', { origin: 'jellykit' }],
  ['blur-and-redact-image', 'Blur & Redact Image', 'Paint blur or solid black redactions over faces, emails, and license plates.', 'Metadata & Privacy', 'redact-blur', { origin: 'jellykit' }],
  ['pixelate-area', 'Pixelate Area', 'Selectively pixelate sensitive regions of screenshots or photos.', 'Metadata & Privacy', 'pixelate-area', { origin: 'jellykit' }],
  ['color-extractor', 'Color Extractor', 'Extract dominant swatches and hex codes from any photograph.', 'Color & Palettes', 'color-extract', { origin: 'jellykit' }],
  ['palette-from-image', 'Palette from Image', 'Turn any photo into a CSS-ready color palette with export.', 'Color & Palettes', 'palette', { origin: 'jellykit' }],
  ['color-blindness-check-image', 'Color Blindness Check (Image)', 'Preview UI screenshots under deuteranopia, protanopia, and tritanopia.', 'Color & Palettes', 'colorblind', { origin: 'jellykit' }],
  ['color-blindness-simulator', 'Color Blindness Simulator', 'Simulate 4 types of color vision deficiency on any uploaded image.', 'Color & Palettes', 'colorblind', { origin: 'jellykit' }],

  // Filters & Effects (21+ Jellykit effects)
  ['image-filters', 'Image Filters (Film Looks)', 'Apply curated film looks including Noir, Warm, Matte, Vivid, and Fade.', 'Filters & Effects', 'filters', { origin: 'jellykit' }],
  ['image-effects', 'Image Effects Suite (21+)', 'Apply duotone, halftone, sketch, emboss, edges, posterize, and more.', 'Filters & Effects', 'effects', { origin: 'jellykit' }],
  ['grayscale-image', 'Grayscale Image', 'Convert any color photo to balanced black and white.', 'Filters & Effects', 'grayscale', { origin: 'jellykit' }],
  ['sepia-filter', 'Sepia Filter', 'Apply warm vintage brown photographic toning.', 'Filters & Effects', 'sepia', { origin: 'jellykit' }],
  ['invert-colors-image', 'Invert Colors', 'Generate a clean color negative of any image.', 'Filters & Effects', 'invert', { origin: 'jellykit' }],
  ['duotone-effect', 'Duotone Effect', 'Map shadows and highlights to any two custom brand colors.', 'Filters & Effects', 'duotone', { origin: 'jellykit' }],
  ['posterize-image', 'Posterize Image', 'Quantize tonal levels into bold graphic poster bands.', 'Filters & Effects', 'posterize', { origin: 'jellykit' }],
  ['black-white-threshold', 'Black & White Threshold', 'Convert to pure 1-bit black and white with adjustable cutoff.', 'Filters & Effects', 'threshold', { origin: 'jellykit' }],
  ['emboss-effect', 'Emboss Effect', 'Render a tactile raised relief surface look.', 'Filters & Effects', 'emboss', { origin: 'jellykit' }],
  ['edge-detection', 'Edge Detection (Sobel)', 'Extract crisp Sobel outlines and contours from any image.', 'Filters & Effects', 'edge-detect', { origin: 'jellykit' }],
  ['photo-to-pencil-sketch', 'Photo to Pencil Sketch', 'Transform photographs into shaded graphite pencil drawings.', 'Filters & Effects', 'pencil-sketch', { origin: 'jellykit' }],
  ['halftone-generator', 'Halftone Dot Generator', 'Create comic-style CMYK or monochrome dot screens.', 'Filters & Effects', 'halftone', { origin: 'jellykit' }],
  ['pixelate-image', 'Pixelate Whole Image', 'Give any photo a crisp retro pixel-art mosaic look.', 'Filters & Effects', 'pixelate', { origin: 'jellykit' }],
  ['colorize-image', 'Colorize / Tint Image', 'Tint a whole image evenly with a chosen accent hue.', 'Filters & Effects', 'colorize', { origin: 'jellykit' }],
  ['vignette-image', 'Vignette Effect', 'Softly darken outer corners to focus viewer attention.', 'Filters & Effects', 'vignette', { origin: 'jellykit' }],
  ['film-grain', 'Film Grain', 'Add authentic analog 35mm grain and texture.', 'Filters & Effects', 'grain', { origin: 'jellykit' }],
  ['blur-image', 'Blur Image', 'Apply smooth Gaussian blur for clean backdrop cards.', 'Filters & Effects', 'blur', { origin: 'jellykit' }],
  ['sharpen-image', 'Sharpen Image', 'Boost micro-contrast and crispness using convolution kernels.', 'Filters & Effects', 'sharpen', { origin: 'jellykit' }],
  ['gamma-correction', 'Gamma Correction', 'Brighten or darken midtones cleanly without clipping highlights.', 'Filters & Effects', 'gamma', { origin: 'jellykit' }],
  ['hue-shift', 'Hue Shift', 'Rotate every pixel hue smoothly around the 360° color wheel.', 'Filters & Effects', 'hue-shift', { origin: 'jellykit' }],
  ['solarize-image', 'Solarize Image', 'Create classic darkroom Sabattier partially inverted tones.', 'Filters & Effects', 'solarize', { origin: 'jellykit' }],

  // Framing, Mockups, Collage & Stitching
  ['add-border-frame', 'Add Border & Frame', 'Wrap photos with clean padding, drop shadows, and colored backdrops.', 'Framing & Mockups', 'border-frame', { origin: 'jellykit' }],
  ['rounded-corners', 'Rounded Corners', 'Round image corners cleanly onto transparent PNG.', 'Framing & Mockups', 'rounded', { origin: 'jellykit' }],
  ['circle-crop', 'Circle Crop', 'Crop portraits and logos into crisp transparent circles.', 'Framing & Mockups', 'circle-crop', { origin: 'jellykit' }],
  ['stitch-screenshots-vertical', 'Stitch Screenshots (Vertical)', 'Join multiple scrolling screenshots vertically into one image.', 'Layout & Collage', 'stitch-v', { origin: 'jellykit' }],
  ['stitch-images-horizontal', 'Stitch Images (Side by Side)', 'Join multiple photos horizontally left-to-right.', 'Layout & Collage', 'stitch-h', { origin: 'jellykit' }],
  ['image-splitter', 'Image Splitter (Grid)', 'Slice a photo into a 2×2, 3×3, or custom tile grid for carousels.', 'Layout & Collage', 'split-grid', { origin: 'jellykit', outputs: ['application/zip'] }],
  ['image-combiner', 'Image Combiner', 'Combine images side-by-side or stacked with spacing control.', 'Layout & Collage', 'combine', { origin: 'jellykit' }],
  ['contact-sheet', 'Contact Sheet', 'Arrange a batch of photos into a captioned grid sheet.', 'Layout & Collage', 'contact-sheet', { origin: 'jellykit' }],
  ['collage-maker', 'Collage Maker', 'Arrange 2 to 9 photos into balanced grid layouts and export.', 'Layout & Collage', 'collage', { origin: 'hellyeah' }],
  ['passport-photo', 'Passport & ID Photo Maker', 'Size headshots to official country passport dimensions with print sheet.', 'Layout & Collage', 'passport', { origin: 'hellyeah' }],
  ['browser-mockup', 'Browser Mockup', 'Place screenshots inside a crisp modern browser window frame.', 'Framing & Mockups', 'mockup-browser', { origin: 'jellykit' }],
  ['macos-window-frame', 'macOS Window Frame', 'Frame screenshots in a macOS window with traffic-light controls.', 'Framing & Mockups', 'mockup-macos', { origin: 'jellykit' }],
  ['windows-window-frame', 'Windows Window Frame', 'Frame UI shots inside a clean Windows-style title bar.', 'Framing & Mockups', 'mockup-windows', { origin: 'jellykit' }],
  ['phone-mockup', 'Phone Mockup', 'Display mobile app screens inside a sleek smartphone bezel.', 'Framing & Mockups', 'mockup-phone', { origin: 'jellykit' }],
  ['laptop-mockup', 'Laptop Mockup', 'Showcase web apps inside a clean laptop viewport.', 'Framing & Mockups', 'mockup-laptop', { origin: 'jellykit' }],

  // Background & Chroma Removal, Text & Watermark
  ['remove-solid-background', 'Remove Solid Background', 'Turn plain studio or white backdrops transparent cleanly.', 'Cutouts & Chroma', 'remove-solid-bg', { origin: 'jellykit' }],
  ['remove-white-background', 'Remove White Background', 'Punch out white pixels including enclosed letter counters.', 'Cutouts & Chroma', 'remove-white-bg', { origin: 'jellykit' }],
  ['signature-extractor', 'Signature Extractor', 'Lift a handwritten pen signature off paper as a transparent PNG.', 'Cutouts & Chroma', 'signature-extract', { origin: 'jellykit' }],
  ['green-screen-remover', 'Green Screen Remover', 'Chroma-key green or blue backgrounds with spill suppression.', 'Cutouts & Chroma', 'chroma-key', { origin: 'jellykit' }],
  ['image-watermark', 'Image Watermark', 'Stamp text or tiled watermarks across one or many images.', 'Text & Overlays', 'watermark', { batch: true, origin: 'jellykit' }],
  ['add-caption-to-image', 'Add Caption to Image', 'Attach a clean typography bar above or below any image.', 'Text & Overlays', 'caption', { origin: 'jellykit' }],
  ['add-text-to-image', 'Add Text to Image', 'Place styled text with font, outline, shadow, and positioning.', 'Text & Overlays', 'add-text', { origin: 'jellykit' }],
  ['meme-generator-img', 'Meme Generator', 'Add classic top and bottom impact text with outline to any photo.', 'Text & Overlays', 'meme', { origin: 'jellykit' }],

  // Icons, Sprites, GIFs, Generators, Camera
  ['favicon-generator', 'Favicon Generator', 'Generate favicon.ico, PNG favicons, Apple Touch, and PWA icons.', 'Icons & Favicons', 'favicon', { origin: 'jellykit', outputs: ['application/zip'] }],
  ['letter-emoji-favicon', 'Letter / Emoji Favicon', 'Create crisp favicons directly from initials or an emoji.', 'Icons & Favicons', 'letter-favicon', { origin: 'jellykit' }],
  ['app-icon-generator', 'App Icon Generator', 'Export every iOS and Android launcher icon size from one source image.', 'Icons & Favicons', 'app-icons', { origin: 'jellykit', outputs: ['application/zip'] }],
  ['sprite-sheet-generator', 'Sprite Sheet Generator', 'Pack icon frames into one PNG sprite sheet with CSS & JSON coords.', 'Developer & Export', 'sprite-sheet', { origin: 'jellykit' }],
  ['placeholder-image-generator', 'Placeholder Image Generator', 'Generate dummy images of any dimensions as PNG, JPG, WebP, or SVG.', 'Generators', 'placeholder', { origin: 'jellykit' }],
  ['background-generator', 'Background Wallpaper Generator', 'Create custom mesh, gradient, noise, and pattern wallpapers.', 'Generators', 'bg-gen', { origin: 'jellykit' }],
  ['mesh-gradient-generator', 'Mesh Gradient Generator', 'Blend soft multi-color aurora gradients at any resolution.', 'Generators', 'mesh-gradient', { origin: 'jellykit' }],
  ['pattern-generator-img', 'Pattern Generator', 'Export seamless dots, grids, stripes, waves, and geometric PNGs.', 'Generators', 'pattern-gen', { origin: 'jellykit' }],
  ['noise-texture-generator', 'Noise Texture Generator', 'Generate fine film or frosted noise PNG textures.', 'Generators', 'noise-gen', { origin: 'jellykit' }],
  ['css-pattern-generator-img', 'CSS Pattern Generator', 'Design repeating patterns and copy pure CSS background rules.', 'Generators', 'css-pattern', { origin: 'jellykit' }],
  ['gif-maker', 'GIF Maker', 'Combine a sequence of images into a smooth animated GIF or WebM loop.', 'Animation & Camera', 'gif-maker', { origin: 'jellykit' }],
  ['gif-frame-extractor', 'GIF Frame Extractor', 'Split animated GIFs into individual downloadable frame PNGs.', 'Animation & Camera', 'gif-frames', { origin: 'jellykit' }],
  ['webcam-photo', 'Webcam Photo Booth', 'Capture countdown photos directly from your camera with filters.', 'Animation & Camera', 'webcam', { origin: 'jellykit' }],
  ['images-to-pdf-img', 'Images to PDF', 'Assemble multiple photos into a clean single PDF document.', 'Developer & Export', 'images-to-pdf', { origin: 'jellykit', outputs: ['application/pdf'] }],
  ['pdf-to-images-img', 'PDF to Images', 'Render PDF pages directly to crisp PNG or JPEG files.', 'Developer & Export', 'pdf-to-images', { origin: 'jellykit', accepts: ['application/pdf'] }],
  ['extract-pdf-images-img', 'Extract PDF Images', 'Extract embedded photos from inside a PDF.', 'Developer & Export', 'extract-pdf-images', { origin: 'jellykit', accepts: ['application/pdf'] }],

  // Extra OmniForge depth to reach 110+ Image tools
  ['smart-focal-crop', 'Smart Focal Cropper', 'Auto-crop photos around high-contrast focal regions for avatars.', 'On-Device AI', 'smart-crop', { ai: true, origin: 'omniforge' }],
  ['histogram-levels-viewer', 'RGB Histogram & Levels', 'Inspect live R/G/B luminance histograms and adjust black/white points.', 'Metadata & Privacy', 'histogram', { origin: 'omniforge' }],
  ['dither-1bit', 'Floyd-Steinberg 1-Bit Dither', 'Convert photos to crisp retro e-ink / newspaper dithered bitmaps.', 'Filters & Effects', 'dither', { origin: 'omniforge' }],
  ['color-lut-presets', 'Cinematic Tone Curve Presets', 'Apply Teal-Orange, Matte Film, and Crisp Editorial tone curves.', 'Filters & Effects', 'lut', { origin: 'omniforge' }],
  ['webp-animation-maker', 'Animated Collage / Slide Exporter', 'Combine frames with timing control into downloadable WebM/GIF loops.', 'Animation & Camera', 'gif-maker', { origin: 'omniforge' }],
];

export const IMAGE_TOOLS: ToolDefinition[] = RAW_IMAGE_TOOLS.map(
  ([slug, name, description, shelf, mode, opts = {}]) => ({
    slug,
    name,
    description,
    studio: 'image',
    shelf,
    engine: opts.ai ? 'image-ai' : 'image-workbench',
    mode,
    accepts: opts.accepts ?? ['image/*', '.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif'],
    outputs: opts.outputs ?? ['image/png', 'image/jpeg', 'image/webp'],
    handoffTargets: opts.handoff ?? ['image-compressor', 'image-resizer', 'images-to-pdf', 'screenshot-studio', 'p2p-file-share'],
    isFlagship: opts.flagship,
    isAI: opts.ai,
    aiModelSize: opts.aiSize,
    batchSupported: opts.batch,
    badgeSignal: opts.signal,
    keywords: [name.toLowerCase(), shelf.toLowerCase(), 'image', 'photo', 'offline'],
    sourceOrigin: opts.origin ?? 'merged',
  })
);
