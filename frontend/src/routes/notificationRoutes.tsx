import { RouteObject } from 'react-router-dom'
import Scheduled from '../pages/dashboard/Scheduled'
import Archive from '../pages/dashboard/Archive'

export const notificationRoutes: RouteObject[] = [
  {
    path: 'notifications',
    children: [
      {
        path: 'scheduled',
        element: <Scheduled />
      },
      {
        path: 'archive',
        element: <Archive />
      }
    ]
  }
] 