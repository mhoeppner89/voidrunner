// Three separable box convolutions approximate CSS blur(sigma). Samples beyond
// a painted layer are transparent. Running sums keep the cost linear in pixels.
function boxLines(src, dst, length, lines, step, lineStep, radius) {
    const weight = 1 / (2 * radius + 1);
    for (let line = 0; line < lines; line++) {
        const start = line * lineStep;
        let sum = 0;
        for (let i = 0; i <= radius && i < length; i++) sum += src[start + i * step];
        for (let i = 0; i < length; i++) {
            dst[start + i * step] = sum * weight;
            if (i >= radius) sum -= src[start + (i - radius) * step];
            if (i + radius + 1 < length) sum += src[start + (i + radius + 1) * step];
        }
    }
}

export function blurImageData({data, width, height}, sigma, alphaOnly = false) {
    if (!(sigma > 0) || !Number.isFinite(sigma)) return;
    // A box of radius r has variance r(r+1)/3. Mix the two nearest
    // integer radii so the three variances add up to sigma squared.
    const lower = Math.floor((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2);
    const wider = Math.round(3 * (sigma * sigma - lower * (lower + 1)) / (2 * (lower + 1)));
    const radii = [0, 1, 2].map(i => lower + Number(i >= 3 - wider));
    // Keep the halo between passes so coverage at the edge matches a layer
    // blurred on transparent black and then cropped to the canvas.
    const pad = radii[0] + radii[1] + radii[2];
    if (!pad) return;
    const stride = width + 2 * pad, rows = height + 2 * pad;
    const plane = new Float32Array(stride * rows);
    const scratch = new Float32Array(plane.length);
    // ImageData exposes straight RGB. Blur premultiplied colours and divide
    // by blurred coverage, so transparent texels cannot bleed colour.
    const alpha = alphaOnly ? null : new Float32Array(width * height);
    for (const channel of alphaOnly ? [3] : [3, 0, 1, 2]) {
        plane.fill(0);
        for (let y = 0; y < height; y++) {
            const start = (y + pad) * stride + pad;
            for (let x = 0; x < width; x++) {
                const i = 4 * (y * width + x);
                plane[start + x] = channel === 3 ? data[i + 3] : data[i + channel] * data[i + 3];
            }
        }
        for (const radius of radii) {
            if (!radius) continue;
            boxLines(plane, scratch, stride, rows, 1, stride, radius);
            boxLines(scratch, plane, rows, stride, stride, 1, radius);
        }
        for (let y = 0; y < height; y++) {
            const start = (y + pad) * stride + pad;
            for (let x = 0; x < width; x++) {
                const i = y * width + x, value = plane[start + x];
                if (alphaOnly) data[4 * i + 3] = value;
                else if (channel === 3) alpha[i] = value;
                else data[4 * i + channel] = alpha[i] >= 0.5 ? value / alpha[i] : 0;
            }
        }
    }
    if (alpha) for (let i = 0; i < alpha.length; i++) data[4 * i + 3] = alpha[i];
}

export function blurCanvas(context, sigma, alphaOnly = false) {
    const pixels = context.getImageData(0, 0, context.canvas.width, context.canvas.height);
    blurImageData(pixels, sigma, alphaOnly);
    context.putImageData(pixels, 0, 0);
}
