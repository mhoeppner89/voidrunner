// Access literal pools and inline radio calls without booting the renderer.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {parse} from 'acorn';
import {root} from './common.mjs';

export const keyName = node => node?.name ?? node?.value;
export const callName = node => keyName(node.callee?.property ?? node.callee);
export const prop = (node,key) => node?.properties?.find(p => keyName(p.key) === key)?.value;
const cache = new Map();
export function source(file) {
    if (!cache.has(file)) {
        const code = readFileSync(join(root, 'src/game', file + '.js'), 'utf8');
        const tree = parse(code, {ecmaVersion:'latest', sourceType:'module'});
        cache.set(file, tree);
    }
    return cache.get(file);
}
export function* walk(node, parents = []) {
    if (!node?.type) return;
    yield {node, parents};
    const path = [...parents, node];
    for (const value of Object.values(node)) {
        if (Array.isArray(value)) { for (const child of value) yield* walk(child, path); }
        else if (value?.type) yield* walk(value, path);
    }
}
export function declaration(file,name) {
    for (const {node} of walk(source(file))) if (node.type==='VariableDeclarator' && node.id.name===name) return node.init;
    throw Error('Missing declaration ' + file + '.' + name);
}
export function owner(parents) {
    return parents.toReversed().map(n => n.type==='FunctionDeclaration' ? n.id.name :
        n.type==='MethodDefinition' || (n.type==='Property' && n.method) ? keyName(n.key) : null).find(Boolean);
}
export function literal(node) {
    if (node?.type==='Literal') return node.value;
    if (node?.type==='ArrayExpression') return node.elements.map(literal);
    if (node?.type==='ObjectExpression') return Object.fromEntries(node.properties.map(p => [keyName(p.key),literal(p.value)]));
    if (node?.type==='CallExpression' && ['freeze','t','text','distressText'].includes(callName(node))) return literal(node.arguments[0]);
    throw Error('Expected voice data literal, found ' + node?.type);
}
// Only the returned text branches are spoken. Tests, format parameters and
// downstream UI arguments (button labels, titles, durations) stay out.
export function branches(node) {
    if (!node) return [];
    if (node.type==='ConditionalExpression') return [...branches(node.consequent),...branches(node.alternate)];
    // Squadron sessions send the same warning key that solo sessions translate locally.
    if (node.type==='CallExpression' && node.callee.type==='ConditionalExpression' &&
        keyName(node.callee.consequent)==='objectiveKey' && keyName(node.callee.alternate)==='t')
        return branches(node.arguments[0]);
    if (node.type==='CallExpression' && ['t','distressText','text'].includes(callName(node))) return branches(node.arguments[0]);
    if (node.type==='Literal' && typeof node.value==='string') return [node.value];
    if (node.type==='ArrayExpression') return [literal(node)];
    return [];
}
