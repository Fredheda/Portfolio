export const terminalInput = (page) => page.getByPlaceholder('ask me anything...');

export const diagramSvg = (page) => page.locator('figure[aria-label="Architecture diagram"] svg');

export const highlightedCards = (page) => page.locator('#projects a.ring-2');

export const blogMath = (page) => page.locator('.blog-prose math');
export const blogStringToken = (page) => page.locator('.blog-prose pre code .hljs-string');
export const blogImages = (page) => page.locator('.blog-prose img');
export const robotsMeta = (page) => page.locator('meta[name="robots"]');

export const fredbotMath = (page) => page.locator('#fredbot math');
