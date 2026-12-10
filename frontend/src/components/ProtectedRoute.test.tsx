import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from './ProtectedRoute';
import { useAuth } from '../lib/auth';

vi.mock('../lib/auth', () => ({
  useAuth: vi.fn(),
}));

const mockedUseAuth = useAuth as unknown as ReturnType<typeof vi.fn>;

function renderProtected(roles?: Array<'ADMIN' | 'SUPERVISOR' | 'OFFICER'>) {
  return render(
    <MemoryRouter initialEntries={['/protected']}>
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route path="/dashboard" element={<div>Dashboard Page</div>} />
        <Route element={<ProtectedRoute roles={roles} />}>
          <Route path="/protected" element={<div>Protected Content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    mockedUseAuth.mockReset();
  });

  it('shows a loading indicator while auth state is resolving, instead of redirecting prematurely', () => {
    mockedUseAuth.mockReturnValue({ user: null, loading: true });
    renderProtected();
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    expect(screen.queryByText('Login Page')).not.toBeInTheDocument();
  });

  it('redirects to /login when there is no authenticated user', () => {
    mockedUseAuth.mockReturnValue({ user: null, loading: false });
    renderProtected();
    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('renders the protected content when the user role is allowed', () => {
    mockedUseAuth.mockReturnValue({ user: { id: '1', role: 'ADMIN', jurisdiction: 'UP' }, loading: false });
    renderProtected(['ADMIN', 'SUPERVISOR']);
    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });

  it('redirects a logged-in user whose role is not permitted away to /dashboard, not /login', () => {
    mockedUseAuth.mockReturnValue({ user: { id: '2', role: 'OFFICER', jurisdiction: 'UP' }, loading: false });
    renderProtected(['ADMIN']);
    expect(screen.getByText('Dashboard Page')).toBeInTheDocument();
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('allows any authenticated role through when no roles restriction is given', () => {
    mockedUseAuth.mockReturnValue({ user: { id: '3', role: 'OFFICER', jurisdiction: 'UP' }, loading: false });
    renderProtected(undefined);
    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });
});
