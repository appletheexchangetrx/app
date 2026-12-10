import { createBrowserRouter } from 'react-router-dom'
import { RoutePlaceholder } from '../pages/RoutePlaceholder'

export const router = createBrowserRouter([
  { path: '/', element: <RoutePlaceholder title="Home" /> },
  { path: '/shop', element: <RoutePlaceholder title="Shop" /> },
  { path: '/wishlist', element: <RoutePlaceholder title="Wishlist" /> },
  { path: '/profile', element: <RoutePlaceholder title="Profile" /> },
  { path: '/product/:id', element: <RoutePlaceholder title="Product" /> },
  { path: '/cart', element: <RoutePlaceholder title="Cart" /> },
  { path: '/checkout', element: <RoutePlaceholder title="Checkout" /> },
  { path: '/livechat', element: <RoutePlaceholder title="Livechat" /> },
  { path: '/search', element: <RoutePlaceholder title="Search" /> },
  { path: '/orders', element: <RoutePlaceholder title="Orders" /> },
  { path: '/orders/:id', element: <RoutePlaceholder title="Order Detail" /> },
  { path: '/login', element: <RoutePlaceholder title="Login" /> },
  { path: '/register', element: <RoutePlaceholder title="Register" /> },
  { path: '*', element: <RoutePlaceholder title="Page Not Found" /> },
])
