import swaggerJsdoc from 'swagger-jsdoc';
import { env } from '../config/env';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'THE STUDY CLUB API',
      version: '1.0.0',
      description: 'REST API documentation for THE STUDY CLUB full-stack platform',
    },
    servers: [
      {
        url: env.API_BASE_URL,
        description: 'API v1 Server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  apis: [],
};

export const swaggerSpec = swaggerJsdoc(options);
