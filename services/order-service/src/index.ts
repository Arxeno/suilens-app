import { Elysia } from 'elysia';
import { cors } from '@elysiajs/cors';
import { orderRoutes } from './routes/order.routes';

const app = new Elysia()
  .use(cors())
  .use(orderRoutes)
  .get('/health', () => ({ status: 'ok', service: 'order-service' }))
  .listen(3002);

console.log(`Order Service running at http://localhost:${app.server?.port}`);
