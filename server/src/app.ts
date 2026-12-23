// Builds the Express app (without starting a server) so tests can import it with Supertest.
import express from 'express';
import { corsMiddleware } from './middlewares/cors';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import apiRoutes from './routes';

const app = express();

app.disable('x-powered-by');
app.use(corsMiddleware); // 1. CORS + origin guard
app.use(express.json({ limit: '1mb' })); // 2. parse JSON bodies into req.body
app.use('/api', apiRoutes); // 3. all API routes
app.use(notFoundHandler); // 4. unknown URL -> 404 JSON
app.use(errorHandler); // 5. any thrown error -> clean JSON (must be last)

export default app;
