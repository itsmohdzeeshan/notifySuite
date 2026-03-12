import { RouteObject } from 'react-router-dom'
import Templates from '../pages/management/Templates'
import Subscribers from '../pages/management/Subscribers'
import Tags from '../pages/management/Tags'
import Projects from '../pages/management/Projects'

export const managementRoutes: RouteObject[] = [
  // {
  //   path: 'templates',
  //   element: <Templates />
  // },
  {
    path: 'subscribers',
    element: <Subscribers />
  },
  {
    path: 'tags',
    element: <Tags />
  },
  {
    path: 'projects',
    element: <Projects />
  }
] 