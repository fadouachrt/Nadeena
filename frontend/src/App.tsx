import { ToastProvider } from './shared/ui'
import { AppShell } from './app/AppShell'
import { ErrorBoundary } from './app/errors/ErrorBoundary'
import { AuthProvider, useAuth } from './features/auth/AuthProvider'
import { SignOutButton } from './features/auth/components/SignOutButton'

// The session is restored by AuthProvider and passed to the shell as the real account.
function AppContent() {
  const { user } = useAuth()

  // Names shown in the shell (sidebar user block, avatar). The club name is not
  // part of the login response yet, so the club card stays hidden for now.
  const profile = user ? { user_name: user.full_name } : undefined

  return (
    <AppShell
      account={user}
      profile={profile}
      topbarEnd={user ? <SignOutButton /> : undefined}
    />
  )
}

function App() {
  return (
    // Last line of defence: an error outside the pages (for example in the layout itself) shows a recovery page.
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  )
}

export default App
