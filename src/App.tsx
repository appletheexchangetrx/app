import { RouterProvider } from 'react-router-dom'
import { router } from './app/router'
import { AuthProvider } from './state/authStore'
import { CatalogProvider } from './state/catalogStore'
import { CommerceProvider } from './state/commerceStore'
import { PwaProvider } from './state/pwaStore'

export default function App() {
  return (
    <PwaProvider>
      <AuthProvider>
        <CatalogProvider>
          <CommerceProvider>
            <RouterProvider router={router} />
          </CommerceProvider>
        </CatalogProvider>
      </AuthProvider>
    </PwaProvider>
  )
}
