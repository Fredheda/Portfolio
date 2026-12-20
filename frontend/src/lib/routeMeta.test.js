import { describe, expect, it } from 'vitest';
import { renderHead } from './routeMeta';

describe('renderHead', () => {
  it('escapes text so content can never become markup', () => {
    const head = renderHead({
      title: 'Tom & "Jerry" <b>',
      description: "it's <script>",
      url: 'https://frederikheda.com/about',
      image: 'https://frederikheda.com/images/x.jpg',
    });
    expect(head).toContain('content="Tom &amp; &quot;Jerry&quot; &lt;b&gt;"');
    expect(head).toContain('content="it&#39;s &lt;script&gt;"');
    expect(head).not.toContain('<b>');
    expect(head).not.toContain('<script>');
  });
});
