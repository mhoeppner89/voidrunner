export function playtestList() {
    const page = document.createElement('main');
    page.style.cssText = 'height:100dvh;overflow:auto;touch-action:pan-y;background:#102133;color:white;padding:1rem 2rem;font:16px/1.6 system-ui;box-sizing:border-box';
    function line(tag, text, parent = page) {
        const node = document.createElement(tag);
        node.textContent = text;
        parent.append(node);
        return node;
    }
    return {page, line};
}
