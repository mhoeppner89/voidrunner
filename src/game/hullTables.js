// The shipped HUD and turret tables use one JSON string per hull. Opening a
// menu or fitting a turret materializes just that hull's numeric arrays.
export function hullTables(records, expand) {
    const tables = {};
    for (const [id, json] of Object.entries(records)) {
        Object.defineProperty(tables, id, {enumerable:true, configurable:true, get() {
            const value = expand(JSON.parse(json));
            Object.defineProperty(tables, id, {value});
            return value;
        }});
    }
    return tables;
}

// Keep integer millionths until the final division. A zero delta introduces
// a run of identical samples, common on clear lines of fire.
export function expandClearance(mounts) {
    return mounts.map(deltas => {
        const samples = [];
        let value = 0;
        for (let i = 0; i < deltas.length; i++) {
            const delta = deltas[i];
            if (delta) {
                value += delta;
                samples.push(value / 1e6);
            } else {
                const count = deltas[++i], sample = value / 1e6;
                for (let k = 0; k < count; k++) samples.push(sample);
            }
        }
        return samples;
    });
}

// The schematic baker walks filled cells in row order and traces each
// exposed side clockwise. Row spans suffice to recover both original lists.
export function expandProfile({spans, ...profile}) {
    const stride = profile.cols + 2;
    const filled = new Uint8Array((profile.rows + 2) * stride);
    const cells = [], edges = [];
    for (let i = 0; i < spans.length; i += 3) {
        const y = spans[i], end = spans[i + 2];
        for (let x = spans[i + 1]; x <= end; x++) {
            filled[(y + 1) * stride + x + 1] = 1;
            cells.push([x, y]);
        }
    }
    for (const [x, y] of cells) {
        const i = (y + 1) * stride + x + 1;
        if (!filled[i - stride]) edges.push([x, y, x + 1, y]);
        if (!filled[i + 1]) edges.push([x + 1, y, x + 1, y + 1]);
        if (!filled[i + stride]) edges.push([x + 1, y + 1, x, y + 1]);
        if (!filled[i - 1]) edges.push([x, y + 1, x, y]);
    }
    return {...profile, cells, edges};
}
