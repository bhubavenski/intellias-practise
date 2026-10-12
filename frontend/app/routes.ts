import { type RouteConfig, index } from '@react-router/dev/routes';
import { flatRoutes } from '@react-router/fs-routes';

// home.tsx is the landing page, so it's served at / instead of the /home that flatRoutes would give it.
export default [
  index('routes/home.tsx'),
  ...(await flatRoutes({ ignoredRouteFiles: ['**/routes/home.tsx'] })),
] satisfies RouteConfig;
