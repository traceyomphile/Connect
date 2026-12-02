import AuthScreen from './components/AuthScreen'
import ChatApp from './components/ChatApp'
import { useSession } from './hooks/useSession'

export default function App() {
  const { 
    token, 
    user, 
    checking, 
    onAuthenticated, 
    logout 
  } = useSession()

  if (checking) return (
    <div className="boot-screen">
      <span className="brand-mark">C<span>O</span>NNECTED</span><i />
    </div>
  )
  if (!token || !user) return <AuthScreen onAuthenticated={onAuthenticated} />
  return <ChatApp key={user.id} token={token} currentUser={user} onLogout={logout} onSessionUpdated={onAuthenticated} />
}