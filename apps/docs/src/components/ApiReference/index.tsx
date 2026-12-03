import type {ReactNode} from 'react';
import clsx from 'clsx';
import BrowserOnly from '@docusaurus/BrowserOnly';
import Layout from '@theme/Layout';

import styles from './styles.module.css';

export default function ApiReference({spec}: ApiReferenceProps): ReactNode {
  const containerClassName = clsx('container margin-vert--lg', styles.swaggerUi);

  return (
    <Layout title="API" description="The Library Community API, from its OpenAPI spec">
      <div className={containerClassName}>
        <BrowserOnly>{renderSwaggerUi}</BrowserOnly>
      </div>
    </Layout>
  );

  // Swagger UI touches `window` when it's imported, so it can't load during the server-side build.
  function renderSwaggerUi() {
    const SwaggerUI = require('swagger-ui-react').default;
    require('swagger-ui-react/swagger-ui.css');
    // `withCredentials` lets "Try it out" store and send the refresh token cookie.
    return <SwaggerUI spec={spec} withCredentials />;
  }
}

type ApiReferenceProps = {
  spec: object;
};
