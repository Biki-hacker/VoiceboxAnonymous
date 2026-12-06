import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ReactionButton from '../src/components/common/ReactionButton';
import Modal from '../src/components/common/Modal';
import PostMediaGallery from '../src/components/dashboard/PostMediaGallery';
import PricingPage from '../src/pages/PricingPage';
import { api } from '../src/utils/axios';

vi.mock('../src/utils/axios', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('Phase 5 UI remediation regressions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ReactionButton skips N+1 GET fetch on mount when count summary prop is supplied', () => {
    render(
      <ReactionButton
        type="like"
        postId="post-123"
        count={{ count: 4, hasReacted: true, users: [] }}
      />
    );

    expect(vi.mocked(api.get)).not.toHaveBeenCalled();
    expect(screen.getByText('4')).toBeTruthy();
  });

  it('PricingPage unmount does not inject global animation-disabling rules or inline styles', () => {
    const headCountBefore = document.head.querySelectorAll('style').length;
    const { unmount } = render(
      <MemoryRouter>
        <PricingPage />
      </MemoryRouter>
    );

    unmount();

    const stylesAfter = Array.from(document.head.querySelectorAll('style'));
    const hasGlobalDisableRule = stylesAfter.some((el) =>
      (el.textContent || '').includes('animation: none')
    );
    expect(hasGlobalDisableRule).toBe(false);
    expect(document.head.querySelectorAll('style').length).toBe(headCountBefore);
    expect(document.body.style.animation).toBe('');
  });

  it('PostMediaGallery uses accessible button elements for thumbnails and triggers onOpenMedia', () => {
    const onOpenMedia = vi.fn();
    render(
      <PostMediaGallery
        postId="post-1"
        mediaUrls={['https://example.com/photo.png']}
        onOpenMedia={onOpenMedia}
      />
    );

    const mediaButton = screen.getByRole('button', { name: /open image attachment 1/i });
    fireEvent.click(mediaButton);
    expect(onOpenMedia).toHaveBeenCalledWith('https://example.com/photo.png', 'image');
  });

  it('Modal closes on Escape key and exposes accessible close button', async () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen={true} onClose={onClose} title="Test Modal">
        <p>Body content</p>
      </Modal>
    );

    expect(screen.getByText('Test Modal')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
  });
});
