# Deployment Guide

## 🚀 Expense Tracker Deployment Guide

This guide covers deployment options for the OCR Expense Tracker application.

## Prerequisites

- Node.js 18+ and npm 8+
- MongoDB instance (local or cloud)
- AI/ML API key for OCR functionality
- Environment variables configured

## Environment Setup

Create `.env` files in both `backend/` and `frontend/` directories based on the examples provided:

### Backend Environment Variables
```bash
NODE_ENV=production
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_jwt_secret_min_32_chars
AIML_API_KEY=your_ai_api_key
FRONTEND_URL=https://your-frontend-domain.com
```

### Frontend Environment Variables
```bash
REACT_APP_API_URL=https://your-backend-domain.com
```

## Deployment Options

### 1. Local Development
```bash
# Install all dependencies
npm run install:all

# Start development servers
npm start
```

### 2. Docker Deployment
```bash
# Build and start containers
docker-compose up -d

# View logs
docker-compose logs -f

# Stop containers
docker-compose down
```

### 3. Cloud Deployment

#### Frontend - Vercel
1. Connect your GitHub repository to Vercel
2. Set environment variables in Vercel dashboard
3. Deploy automatically on push to main branch

#### Backend - Railway
1. Connect repository to Railway
2. Configure environment variables
3. Deploy with automatic builds

#### Database - MongoDB Atlas
1. Create MongoDB Atlas cluster
2. Configure network access and database users
3. Get connection string for MONGODB_URI

## Testing

### Run All Tests
```bash
npm test
```

### Individual Test Suites
```bash
# Backend tests
npm run test:backend

# Frontend tests
npm run test:frontend

# E2E tests (requires Cypress installation)
npm run test:e2e
```

## Monitoring and Performance

### Health Checks
- Backend: `GET /api/monitoring/health`
- Frontend: `GET /health`

### Performance Monitoring
- Server metrics: `GET /api/monitoring/metrics`
- Performance data: `GET /api/monitoring/performance`

### Security
- Rate limiting enabled
- Security headers configured
- Input validation implemented
- Error tracking available

## Production Considerations

1. **Database Indexing**: Ensure proper indexes on frequently queried fields
2. **Image Storage**: Consider cloud storage (AWS S3) for production
3. **CDN**: Use CDN for static assets
4. **Monitoring**: Set up external monitoring (DataDog, New Relic)
5. **Backups**: Configure regular database backups
6. **SSL**: Enable HTTPS with valid certificates
7. **Error Tracking**: Configure Sentry or similar service

## Scaling

### Horizontal Scaling
- Use load balancer (Nginx, AWS ALB)
- Scale backend instances
- Use Redis for session storage

### Database Scaling
- Read replicas for query optimization
- Sharding for large datasets
- Connection pooling

### Caching
- Redis for API response caching
- CDN for static assets
- Browser caching headers

## Troubleshooting

### Common Issues
1. **CORS Errors**: Check FRONTEND_URL configuration
2. **Database Connection**: Verify MONGODB_URI and network access
3. **OCR API Issues**: Check AIML_API_KEY and rate limits
4. **Build Failures**: Ensure Node.js version compatibility

### Logs and Debugging
- Check application logs
- Monitor system resources
- Review error tracking dashboards
- Use health check endpoints

## Support

For deployment assistance:
1. Check application logs
2. Review environment variables
3. Test database connectivity
4. Verify API key functionality

---

**Note**: This application is production-ready with comprehensive testing, monitoring, and deployment configurations implemented according to the PRD specifications.