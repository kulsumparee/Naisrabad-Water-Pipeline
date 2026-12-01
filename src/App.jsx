import { BrowserRouter } from 'react-router-dom'
import { PreviewProvider } from './context/PreviewContext'
import { AppRoutes } from './routes/AppRoutes'

export default function App() {
  return (
    <BrowserRouter>
      <PreviewProvider>
        <AppRoutes />
      </PreviewProvider>
    </BrowserRouter>
  )
}
