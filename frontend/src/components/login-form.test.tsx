/**
 * QA 2026-10-25 D8: after a session ends mid-work the login says why and
 * returns to the screen the user was on.
 */
import { LoginForm } from '@/components/login-form'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockLogin = vi.fn()

vi.mock('@/shared/auth/useSession', () => ({
  useSession: () => ({ login: mockLogin }),
}))

vi.mock('@/shared/hooks/useToast', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}))

function renderAt(entry: string | { pathname: string; state: unknown }) {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path='/login' element={<LoginForm />} />
        <Route path='/' element={<p>Inicio</p>} />
        <Route path='/screening/:id/apply' element={<p>Captura</p>} />
      </Routes>
    </MemoryRouter>
  )
}

async function submit() {
  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'enf@qa.mx' } })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'secreto' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar al panel' }))
}

describe('LoginForm', () => {
  beforeEach(() => {
    mockLogin.mockReset().mockResolvedValue(undefined)
  })

  it('says the session ended and returns to the screen after signing in', async () => {
    renderAt('/login?reason=session_ended&redirect=%2Fscreening%2Fabc%2Fapply')

    expect(screen.getByRole('status')).toHaveTextContent('Tu sesión terminó')

    await submit()
    expect(await screen.findByText('Captura')).toBeInTheDocument()
  })

  it('returns to the protected route that sent the user to the login', async () => {
    renderAt({
      pathname: '/login',
      state: { from: { pathname: '/screening/abc/apply', search: '' } },
    })

    await submit()
    expect(await screen.findByText('Captura')).toBeInTheDocument()
  })

  it('goes home without a notice on a normal sign in', async () => {
    renderAt('/login')

    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    await submit()
    expect(await screen.findByText('Inicio')).toBeInTheDocument()
  })

  it('ignores a redirect to another site', async () => {
    renderAt('/login?redirect=%2F%2Fevil.example')

    await submit()
    expect(await screen.findByText('Inicio')).toBeInTheDocument()
  })
})
