import { ToastProvider } from './shared/ui'
import { AppShell } from './app/AppShell'
import { ErrorBoundary } from './app/errors/ErrorBoundary'
import { getDevAccount, getDevProfile } from './app/session'

// The account is a development stub until real login exists (P1-02 / P1-03).
// Then replace it with the account of the logged-in user.
const account = getDevAccount()
const profile = account ? getDevProfile(account) : undefined

function App() {
  return (
    // Last line of defence: an error outside the pages (for example in the layout itself) shows a recovery page.
    <ErrorBoundary>
      <ToastProvider>
        <AppShell account={account} profile={profile} />
      </ToastProvider>
    </ErrorBoundary>
  )
}

export default App
