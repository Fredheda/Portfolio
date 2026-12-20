import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BlogError, listPosts } from '../lib/blogApi';
import BlogIndex from './BlogIndex';

vi.mock('../lib/blogApi', async (original) => ({ ...(await original()), listPosts: vi.fn() }));

const post = (slug, title, extra = {}) => ({
  postId: slug,
  slug,
  title,
  summary: `About ${title}.`,
  tags: ['maths'],
  publishedAt: '2026-11-10T08:00:00Z',
  updatedAt: '2026-11-10T08:00:00Z',
  readingTimeMinutes: 4,
  ...extra,
});

const renderAt = (path = '/blog') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <BlogIndex />
    </MemoryRouter>,
  );

beforeEach(() => vi.mocked(listPosts).mockReset());

describe('BlogIndex', () => {
  it('shows fixed text on failure and loads again on retry', async () => {
    vi.mocked(listPosts)
      .mockRejectedValueOnce(new BlogError('unavailable'))
      .mockResolvedValueOnce({ items: [post('a', 'Alpha')], nextCursor: null });
    renderAt();
    expect(await screen.findByRole('alert')).toHaveTextContent("Posts can't be loaded right now.");
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: 'Alpha' })).toBeInTheDocument();
  });

  it('passes the tag from the address to the API', async () => {
    vi.mocked(listPosts).mockResolvedValue({ items: [], nextCursor: null });
    renderAt('/blog?tag=maths');
    await screen.findByText('No posts yet.');
    expect(listPosts).toHaveBeenCalledWith(expect.objectContaining({ tag: 'maths' }));
    expect(screen.getByRole('link', { name: 'Show all posts' })).toHaveAttribute('href', '/blog');
  });

  it('loads the next page with the cursor and keeps the first page', async () => {
    vi.mocked(listPosts)
      .mockResolvedValueOnce({ items: [post('a', 'Alpha')], nextCursor: 'c2' })
      .mockResolvedValueOnce({ items: [post('b', 'Beta')], nextCursor: null });
    renderAt();
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByRole('link', { name: 'Beta' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Alpha' })).toBeInTheDocument();
    expect(vi.mocked(listPosts).mock.calls[1][0]).toMatchObject({ cursor: 'c2' });
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

});
