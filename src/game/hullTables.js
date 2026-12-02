// The shipped HUD and turret tables use one JSON string per hull. Opening a
// menu or fitting a turret materializes just that hull's numeric arrays.
export function hullTables(records) {
    const tables = {};
    for (const [id, json] of Object.entries(records)) {
        Object.defineProperty(tables, id, {enumerable:true, configurable:true, get() {
            const value = JSON.parse(json);
            Object.defineProperty(tables, id, {value});
            return value;
        }});
    }
    return tables;
}
