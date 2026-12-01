import { ComponentProps } from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import userReducer from '@/features/UserAuth/slices/userSlice';
import { defaultPrefs } from '@/features/UserAuth/utils/userDefaults';
import { User } from '@/features/UserAuth/types/user';
import UnsavedQueryBanner, { UNSAVED_QUERY_BANNER_DISMISSED_KEY } from '@/features/ResultList/components/UnsavedQueryBanner/UnsavedQueryBanner';

const RESULTS_PATH = '/results?l=Type%202%20Diabetes&q=PK1';

const renderBanner = (user?: User | null, props: ComponentProps<typeof UnsavedQueryBanner> = {}) => render(
  <Provider store={configureStore({
    reducer: { user: userReducer },
    preloadedState: { user: { currentUser: user, currentPrefs: defaultPrefs, currentConfig: null } },
  })}>
    <MemoryRouter initialEntries={[RESULTS_PATH]}>
      <UnsavedQueryBanner {...props} />
    </MemoryRouter>
  </Provider>
);

describe('UnsavedQueryBanner', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('tells a logged-out visitor the query is not saved, with a login link back to this results page', () => {
    renderBanner(null);

    expect(screen.getByRole('status')).toHaveTextContent("this query won't be saved to your Query History");
    expect(screen.getByRole('link', { name: 'Logging in' })).toHaveAttribute('href', `/login?path=${encodeURIComponent(RESULTS_PATH)}`);
  });

  it.each([
    ['a logged-in user', { id: 'user-1' } as unknown as User],
    ['a visitor whose login state is still loading', undefined],
  ])('shows nothing to %s', (_label, user) => {
    renderBanner(user);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('stays dismissed for the rest of the tab session', async () => {
    const { unmount } = renderBanner(null);

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(sessionStorage.getItem(UNSAVED_QUERY_BANNER_DISMISSED_KEY)).toBe('true');

    unmount();
    renderBanner(null);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows regardless of an earlier dismissal, and offers no dismiss button, when it is not dismissible', () => {
    sessionStorage.setItem(UNSAVED_QUERY_BANNER_DISMISSED_KEY, 'true');
    renderBanner(null, { dismissible: false });

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument();
  });
});
