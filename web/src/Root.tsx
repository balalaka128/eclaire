import App from './App'
import StudyDetailPage from './pages/StudyDetailPage'

export default function Root() {
  const match = window.location.pathname.match(/^\/studies\/([^/]+)\/?$/)
  if (match) {
    let registryId: string
    try { registryId = decodeURIComponent(match[1]) }
    catch { registryId = match[1] }
    return <StudyDetailPage registryId={registryId} />
  }
  return <App />
}
