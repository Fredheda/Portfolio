import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import BlogBody from './BlogBody';

const FENCE = '`'.repeat(3);
const renderBody = (markdown) => render(<BlogBody slug="s">{markdown}</BlogBody>).container;

describe('BlogBody maths', () => {
  it('does not link from maths', () => {
    const container = renderBody('$\\href{javascript:alert(1)}{x}$');
    expect(container.querySelector('a')).toBeNull();
  });
});

describe('BlogBody code', () => {
  it('shows an unknown language as plain code', () => {
    const container = renderBody(`${FENCE}nosuchlang\nx = 1\n${FENCE}`);
    expect(container.querySelector('pre code')).toHaveTextContent('x = 1');
  });

  it('lets a long code line scroll inside its box by keyboard', () => {
    expect(renderBody(`${FENCE}python\nx = 1\n${FENCE}`).querySelector('pre')).toHaveAttribute('tabindex', '0');
  });
});

describe('BlogBody media and links', () => {
  it('drops an image whose target is not allowed and keeps its alt text', () => {
    const container = renderBody('![caption here](http://example.com/x.png)');
    expect(container.querySelector('img')).toBeNull();
    expect(container).toHaveTextContent('caption here');
  });

  it('opens https links safely in a new tab and keeps the text of a blocked link', () => {
    const container = renderBody('[ok](https://example.com) and [bad](javascript:alert(1))');
    const ok = container.querySelector('a');
    expect(ok).toHaveAttribute('target', '_blank');
    expect(ok).toHaveAttribute('rel', 'noopener noreferrer');
    expect(container.querySelectorAll('a').length).toBe(1);
    expect(container).toHaveTextContent('bad');
  });

});

describe('BlogBody structure and safety', () => {
  it('does not render raw HTML', () => {
    const container = renderBody('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">\n\ntext');
    expect(container.querySelector('script, img')).toBeNull();
    // skipHtml: a stray tag renders as nothing, not as literal text.
    expect(container).not.toHaveTextContent('<script>');
    expect(container).toHaveTextContent('text');
  });

  it('leaves prose that looks like markup syntax alone', () => {
    const container = renderBody('Note:foo at 10:30 and ::video-ish and {braces}');
    expect(container).toHaveTextContent('Note:foo at 10:30 and ::video-ish and {braces}');
  });
});

describe('BlogBody video', () => {
  const line = '::video{media="v1" poster="p1" loop muted autoplay caption="A *loop*"}';

  it('renders a figure with controls, the poster and a plain-text caption', () => {
    const container = renderBody(line);
    const video = container.querySelector('figure.blog-video video');
    expect(video).toHaveAttribute('src', '/api/blog/posts/s/media/v1');
    expect(video).toHaveAttribute('poster', '/api/blog/posts/s/media/p1');
    expect(video.loop).toBe(true);
    expect(video.muted).toBe(true);
    expect(video).toHaveAttribute('autoplay');
    expect(video).toHaveAttribute('controls');
    expect(container.querySelector('figcaption')).toHaveTextContent('A *loop*');
  });

  it('keeps a line with a bad media id visible as text', () => {
    const container = renderBody('::video{media="../x"}');
    expect(container.querySelector('video')).toBeNull();
    expect(container).toHaveTextContent('::video{media="../x"}');
  });
});
