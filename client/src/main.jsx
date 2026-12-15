import React from 'react'
import ReactDOM from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
import store from './redux/store'
import { AuthProvider } from './auth'
import App from './App'
import { GlobalLoader } from './components/OrbitalLoader'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <AuthProvider>
          <App />
          <GlobalLoader />
        </AuthProvider>
      </BrowserRouter>
    </Provider>
  </React.StrictMode>,
)