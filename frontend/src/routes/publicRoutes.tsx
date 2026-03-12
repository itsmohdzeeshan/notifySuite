import { RouteObject } from 'react-router-dom'
import Login from '../pages/auth/Login'
import Signup from '../pages/auth/Signup'
import Pricing from '../pages/pricing/Pricing'

export const publicRoutes: RouteObject[] = [
  {
    path: 'login',
    element: <Login />
  },
  {
    path: 'signup',
    element: <Signup />
  },
  {
    path: 'pricing',
    element: <Pricing />
  }
] 