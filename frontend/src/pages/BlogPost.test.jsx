import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getPost } from '../lib/blogApi';
import BlogPost from './BlogPost';

vi.mock('../lib/blogApi', async (original) => ({ ...(await original()), getPost: vi.fn() }));

beforeEach(() => {
  vi.mocked(getPost).mockReset();
});

describe('BlogPost', () => {
  it('makes no request for a slug that is not slug-shaped', () => {
    render(
      <MemoryRouter initialEntries={['/blog/Bad_Slug']}>
        <Routes>
          <Route path="/blog/:slug" element={<BlogPost />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    expect(getPost).not.toHaveBeenCalled();
  });
});
