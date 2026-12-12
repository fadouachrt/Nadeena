import { ToastProvider } from './shared/ui'
import { AppShell } from './app/AppShell'
import { AuthProvider, useAuth } from './features/auth/AuthProvider'
import { SignOutButton } from './features/auth/components/SignOutButton'

// The session is restored by AuthProvider and passed to the shell as the real account.
function AppContent() {
  const { user } = useAuth()

  return (
    <AppShell
      account={user}
      topbarEnd={user ? <SignOutButton /> : undefined}
    />
  )
}

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ToastProvider>
  )
}

export default App
