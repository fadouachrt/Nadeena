import { ToastProvider } from './shared/ui'
import { AppShell } from './app/AppShell'
import { getDevAccount, getDevProfile } from './app/session'

// The account is a development stub until real login exists (P1-02 / P1-03).
// Then replace it with the account of the logged-in user.
const account = getDevAccount()
const profile = getDevProfile(account)

function App() {
  return (
    <ToastProvider>
      <AppShell account={account} profile={profile} />
    </ToastProvider>
  )
}

export default App
